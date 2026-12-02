import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const { supplierId, currency, expectedAt, supplierReference, notes, items } = body;
  if (typeof supplierId !== "string" || !uuid.test(supplierId) ||
      !["GEL", "USD", "EUR"].includes(String(currency)) ||
      (expectedAt != null && expectedAt !== "" && (typeof expectedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(expectedAt))) ||
      (supplierReference != null && (typeof supplierReference !== "string" || supplierReference.length > 160)) ||
      (notes != null && (typeof notes !== "string" || notes.length > 2000)) ||
      !Array.isArray(items) || items.length < 1 || items.length > 100) {
    return NextResponse.json({ error: "Check supplier, currency, date and order lines." }, { status: 400 });
  }
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || typeof item.productId !== "string" || !uuid.test(item.productId) ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100000 ||
        typeof item.unitCost !== "number" || !Number.isFinite(item.unitCost) || item.unitCost < 0) {
      return NextResponse.json({ error: "Each line needs a product, positive integer quantity and non-negative unit cost." }, { status: 400 });
    }
    normalized.push({ product_id: item.productId, quantity: item.quantity, unit_cost: item.unitCost });
  }
  const { data, error } = await supabase.rpc("owner_create_purchase_order", {
    p_supplier_id: supplierId, p_currency: currency,
    p_expected_at: expectedAt || null, p_supplier_reference: supplierReference || null,
    p_notes: notes || null, p_items: normalized
  });
  if (error) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
}
