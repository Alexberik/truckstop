import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile, error: profileError } = await supabase.from("user_profiles")
    .select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const statuses = ["new", "confirmed", "reserved", "paid", "processing", "ready", "shipped", "delivered", "cancelled", "returned", "refunded"];
  const paymentStatuses = ["unpaid", "pending", "partially_paid", "paid", "refunded"];
  if (typeof body.status !== "string" || !statuses.includes(body.status) ||
      typeof body.paymentStatus !== "string" || !paymentStatuses.includes(body.paymentStatus) ||
      typeof body.note !== "string" || body.note.length > 2000) {
    return NextResponse.json({ error: "Check order status, payment status and internal note." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("owner_update_order_status", {
    p_order_id: id, p_status: body.status, p_payment_status: body.paymentStatus, p_note: body.note.trim() || null
  });
  if (error) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
}
