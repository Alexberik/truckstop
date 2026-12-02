import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const allowed = ["sale_price", "sale_currency", "status", "voltage", "min_stock", "public_visible"] as const;

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile, error: profileError } = await supabase.from("user_profiles")
    .select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }

  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => !(allowed as readonly string[]).includes(key))) {
    return NextResponse.json({ error: "Only sale price, currency, status, voltage, minimum stock and storefront visibility can be changed." }, { status: 400 });
  }
  const patch: Record<string, unknown> = {};
  if ("sale_price" in body) {
    if (body.sale_price !== null && (typeof body.sale_price !== "number" || !Number.isFinite(body.sale_price) || body.sale_price < 0)) return NextResponse.json({ error: "Sale price must be a non-negative number or null." }, { status: 400 });
    patch.sale_price = body.sale_price;
  }
  if ("sale_currency" in body) {
    if (typeof body.sale_currency !== "string" || !/^[A-Z]{3}$/.test(body.sale_currency)) return NextResponse.json({ error: "Currency must be a three-letter uppercase code." }, { status: 400 });
    patch.sale_currency = body.sale_currency;
  }
  if ("status" in body) {
    if (typeof body.status !== "string" || body.status.length > 40) return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    patch.status = body.status;
  }
  if ("voltage" in body) {
    if (body.voltage !== null && (typeof body.voltage !== "string" || body.voltage.length > 40)) return NextResponse.json({ error: "Invalid voltage." }, { status: 400 });
    patch.voltage = body.voltage;
  }
  if ("min_stock" in body) {
    if (body.min_stock !== null && (!Number.isInteger(body.min_stock) || Number(body.min_stock) < 0)) return NextResponse.json({ error: "Minimum stock must be a non-negative integer or null." }, { status: 400 });
    patch.min_stock = body.min_stock;
  }
  if ("public_visible" in body) {
    if (typeof body.public_visible !== "boolean") return NextResponse.json({ error: "Storefront visibility must be true or false." }, { status: 400 });
    patch.public_visible = body.public_visible;
  }

  const { id } = await context.params;
  const { data, error } = await supabase.from("products").update(patch).eq("id", id)
    .select("id,sku,status,sale_price,sale_currency,min_stock,voltage,public_visible").maybeSingle();
  if (error) return NextResponse.json({ error: "Database rejected the product update. Check the owner UPDATE migration and RLS policy.", code: error.code }, { status: 403 });
  if (!data) return NextResponse.json({ error: "Product not found or not editable." }, { status: 404 });
  return NextResponse.json({ product: data }, { headers: { "Cache-Control": "private, no-store" } });
}