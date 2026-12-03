import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;
const MAX_PAYLOAD_BYTES = 16 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIONS = new Set([
  "customer.reply.draft",
  "customer.note.propose",
  "order.note.propose",
  "order.status.propose",
  "inventory.adjustment.propose",
  "product.price.propose",
  "purchase_order.draft",
]);
const TARGETS = new Set([
  "customer", "conversation", "message", "order", "product",
  "inventory_balance", "purchase_order",
]);

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized integration request" }, { status: 401 });
}

export async function POST(request: NextRequest) {
  const secret = process.env.N8N_PROPOSAL_HMAC_SECRET;
  if (!secret || secret.length < 32) {
    return NextResponse.json({ error: "Integration endpoint is not configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large" }, { status: 413 });
  }

  const timestampHeader = request.headers.get("x-truckstop-timestamp") ?? "";
  const signatureHeader = request.headers.get("x-truckstop-signature") ?? "";
  const idempotencyKey = request.headers.get("idempotency-key") ?? "";
  const timestamp = Number(timestampHeader);
  if (!/^\d{10}$/.test(timestampHeader) || !Number.isFinite(timestamp) ||
      Math.abs(Date.now() / 1000 - timestamp) > 300 ||
      !/^[a-zA-Z0-9._:-]{8,128}$/.test(idempotencyKey)) {
    return unauthorized();
  }

  const suppliedSignature = signatureHeader.replace(/^sha256=/i, "").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(suppliedSignature)) return unauthorized();
  const expected = createHmac("sha256", secret).update(timestampHeader + "." + rawBody, "utf8").digest();
  const supplied = Buffer.from(suppliedSignature, "hex");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return unauthorized();

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "JSON object required" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const agentKey = typeof body.agent_key === "string" ? body.agent_key.trim() : "";
  const actionType = typeof body.action_type === "string" ? body.action_type : "";
  const targetType = body.target_type == null ? null : body.target_type;
  const targetId = body.target_id == null ? null : body.target_id;
  const payload = body.payload;
  if (!/^[a-z0-9_-]{2,64}$/.test(agentKey) || !ACTIONS.has(actionType)) {
    return NextResponse.json({ error: "Unsupported agent or action type" }, { status: 400 });
  }
  if (targetType !== null && (typeof targetType !== "string" || !TARGETS.has(targetType))) {
    return NextResponse.json({ error: "Unsupported target type" }, { status: 400 });
  }
  if (targetId !== null && (typeof targetId !== "string" || !UUID.test(targetId))) {
    return NextResponse.json({ error: "Invalid target ID" }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      Buffer.byteLength(JSON.stringify(payload), "utf8") > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: "Payload must be a JSON object within 16 KB" }, { status: 400 });
  }

  let expiresAt: string | null = null;
  if (body.expires_at != null) {
    if (typeof body.expires_at !== "string" || !Number.isFinite(Date.parse(body.expires_at))) {
      return NextResponse.json({ error: "Invalid expires_at" }, { status: 400 });
    }
    const expiry = Date.parse(body.expires_at);
    if (expiry <= Date.now() || expiry > Date.now() + 24 * 60 * 60 * 1000) {
      return NextResponse.json({ error: "Expiry must be within the next 24 hours" }, { status: 400 });
    }
    expiresAt = new Date(expiry).toISOString();
  }

  const requestHash = createHmac("sha256", "truckstop-proposal-v1")
    .update(JSON.stringify({ agentKey, actionType, targetType, targetId, payload, expiresAt }))
    .digest("hex");

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc("integration_create_ai_proposal", {
      p_agent_key: agentKey,
      p_action_type: actionType,
      p_target_type: targetType,
      p_target_id: targetId,
      p_payload: payload,
      p_expires_at: expiresAt,
      p_idempotency_key: idempotencyKey,
      p_request_hash: requestHash,
    });
    if (error) {
      const status = error.code === "P0002" ? 404 : error.code === "23514" ? 400 : 409;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    return NextResponse.json({ result: data }, {
      status: data?.duplicate ? 200 : 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Integration service is not configured" }, { status: 503 });
  }
}
