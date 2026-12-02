import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: "Invalid purchase order ID" }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const { warehouseId, items, note, idempotencyKey } = body;
  if (typeof warehouseId !== "string" || !uuid.test(warehouseId) ||
      typeof note !== "string" || note.trim().length < 3 || note.length > 500 ||
      typeof idempotencyKey !== "string" || idempotencyKey.length < 16 || idempotencyKey.length > 100 ||
      !Array.isArray(items) || items.length < 1 || items.length > 100) {
    return NextResponse.json({ error: "Check warehouse, receipt note and received quantities." }, { status: 400 });
  }
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || typeof item.purchaseOrderItemId !== "string" ||
        !uuid.test(item.purchaseOrderItemId) || !Number.isInteger(item.quantityReceived) ||
        item.quantityReceived < 1 || item.quantityReceived > 100000) {
      return NextResponse.json({ error: "Each receipt line needs a valid order item and positive integer quantity." }, { status: 400 });
    }
    normalized.push({ purchase_order_item_id: item.purchaseOrderItemId, quantity_received: item.quantityReceived });
  }
  const { data, error } = await supabase.rpc("owner_receive_purchase_order", {
    p_purchase_order_id: id, p_warehouse_id: warehouseId, p_items: normalized,
    p_note: note.trim(), p_idempotency_key: idempotencyKey
  });
  if (error) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
}
