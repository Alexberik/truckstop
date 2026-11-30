import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error } = await supabase
    .from("products")
    .select("id,sku,legacy_catalog_id,status,sale_price,sale_currency,min_stock,voltage,public_visible,product_translations(language,name)")
    .order("sku", { ascending: true }).limit(500);
  if (error) return NextResponse.json({ error: "Could not load products." }, { status: 500 });
  return NextResponse.json({ products: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}
