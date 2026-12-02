import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
async function ownerClient() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const { data: profile, error: profileError } = await supabase.from("user_profiles")
    .select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) return { response: NextResponse.json({ error: "Owner access required" }, { status: 403 }) };
  return { supabase, user };
}

export async function POST(request: NextRequest) {
  const auth = await ownerClient(); if ("response" in auth) return auth.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const phoneNumberId = typeof body.phoneNumberId === "string" ? body.phoneNumberId.trim() : "";
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  if (!/^\d{5,30}$/.test(phoneNumberId) || !displayName || displayName.length > 80) {
    return NextResponse.json({ error: "Enter a valid Meta Phone number ID and display name." }, { status: 400 });
  }
  const credentialsReady = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.WHATSAPP_APP_SECRET &&
    process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_ACCESS_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID === phoneNumberId
  );
  const { supabase } = auth;
  const existing = await supabase.from("channels").select("id")
    .eq("channel_type", "whatsapp").eq("external_account_id", phoneNumberId).maybeSingle();
  if (existing.error) return NextResponse.json({ error: existing.error.message }, { status: 409 });
  const values = { channel_type: "whatsapp", external_account_id: phoneNumberId, display_name: displayName, enabled: credentialsReady };
  const result = existing.data
    ? await supabase.from("channels").update(values).eq("id", existing.data.id).select("id").single()
    : await supabase.from("channels").insert(values).select("id").single();
  if (result.error) return NextResponse.json({ error: result.error.message }, { status: 409 });
  return NextResponse.json({
    ok: true, enabled: credentialsReady,
    message: credentialsReady ? "WhatsApp channel configured." : "Channel saved. Add the required server environment variables in Vercel, redeploy, then save this Phone number ID again."
  });
}
