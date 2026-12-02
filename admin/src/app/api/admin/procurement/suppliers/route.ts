import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const { name, country, email, contact } = body;
  if (typeof name !== "string" || name.trim().length < 2 || name.length > 160 ||
      (country != null && (typeof country !== "string" || country.length > 100)) ||
      (email != null && (typeof email !== "string" || email.length > 254)) ||
      (contact != null && (typeof contact !== "string" || contact.length > 200))) {
    return NextResponse.json({ error: "Check supplier name and contact fields." }, { status: 400 });
  }
  const { data, error } = await supabase.rpc("owner_create_supplier", {
    p_name: name.trim(), p_country: country ?? null, p_email: email ?? null, p_contact: contact ?? null
  });
  if (error) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
}
