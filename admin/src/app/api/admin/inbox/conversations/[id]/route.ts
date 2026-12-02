import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
    return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });
  let body: { status?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!["open", "pending", "closed", "human_handoff"].includes(body.status || ""))
    return NextResponse.json({ error: "Invalid conversation status" }, { status: 400 });
  const result = await supabase.from("conversations").update({ status: body.status }).eq("id", id).select("id").maybeSingle();
  if (result.error || !result.data) return NextResponse.json({ error: result.error?.message || "Conversation not found" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
