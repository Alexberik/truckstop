import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile, error: profileError } = await supabase.from("user_profiles")
    .select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { productId, warehouseId, quantityDelta, note, idempotencyKey } = body;
  if (typeof productId !== "string" || !UUID.test(productId) ||
      typeof warehouseId !== "string" || !UUID.test(warehouseId) ||
      typeof quantityDelta !== "number" || !Number.isInteger(quantityDelta) ||
      quantityDelta === 0 || Math.abs(quantityDelta) > 100000 ||
      typeof note !== "string" || note.trim().length < 3 || note.length > 500 ||
      typeof idempotencyKey !== "string" || idempotencyKey.length < 16 || idempotencyKey.length > 100) {
    return NextResponse.json({ error: "Check product, warehouse, whole-number quantity, reason and request key." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("owner_adjust_inventory", {
    p_product_id: productId,
    p_warehouse_id: warehouseId,
    p_quantity_delta: quantityDelta,
    p_note: note.trim(),
    p_idempotency_key: idempotencyKey
  });
  if (error) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
}
