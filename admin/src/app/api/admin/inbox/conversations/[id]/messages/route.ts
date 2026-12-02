import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
    return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) return NextResponse.json({ error: "Owner access required" }, { status: 403 });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 4096) return NextResponse.json({ error: "Message must contain 1–4096 characters." }, { status: 400 });

  const { data: conversation, error: conversationError } = await supabase.from("conversations")
    .select("id,customer_id,channel_id,channels!inner(channel_type,external_account_id,enabled)")
    .eq("id", id).maybeSingle();
  if (conversationError || !conversation) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const channel = (Array.isArray(conversation.channels) ? conversation.channels[0] : conversation.channels) as
    { channel_type: string; external_account_id: string | null; enabled: boolean } | null;
  if (!channel || channel.channel_type !== "whatsapp" || !channel.enabled)
    return NextResponse.json({ error: "Replies are currently available only for a configured WhatsApp channel." }, { status: 409 });

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken || channel.external_account_id !== phoneNumberId)
    return NextResponse.json({ error: "WhatsApp server credentials are not configured for this channel." }, { status: 503 });

  const { data: contact, error: contactError } = await supabase.from("customer_contacts")
    .select("contact_value").eq("customer_id", conversation.customer_id).eq("channel_type", "whatsapp").maybeSingle();
  if (contactError || !contact?.contact_value) return NextResponse.json({ error: "Customer WhatsApp number not found." }, { status: 404 });

  const { data: lastInbound, error: inboundError } = await supabase.from("messages")
    .select("created_at").eq("conversation_id", id).eq("direction", "inbound")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (inboundError) return NextResponse.json({ error: inboundError.message }, { status: 409 });
  const inboundAge = lastInbound ? Date.now() - new Date(lastInbound.created_at).getTime() : Number.POSITIVE_INFINITY;
  if (!lastInbound || inboundAge < 0 || inboundAge > 24 * 60 * 60 * 1000)
    return NextResponse.json({ error: "The 24-hour customer-service window has expired. Send an approved WhatsApp template instead; template sending is not enabled yet." }, { status: 409 });

  const pending = await supabase.from("messages").insert({
    conversation_id: id, direction: "outbound", sender_type: "owner",
    content: text, content_type: "text", delivery_status: "sending"
  }).select("id").single();
  if (pending.error) return NextResponse.json({ error: pending.error.message }, { status: 409 });

  const version = /^v\d+\.\d+$/.test(process.env.WHATSAPP_GRAPH_API_VERSION || "")
    ? process.env.WHATSAPP_GRAPH_API_VERSION : "v27.0";
  let response: Response;
  try {
    response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", recipient_type: "individual", to: contact.contact_value,
        type: "text", text: { preview_url: false, body: text }
      }),
      signal: AbortSignal.timeout(20000)
    });
  } catch {
    await supabase.from("messages").update({ delivery_status: "failed" }).eq("id", pending.data.id);
    return NextResponse.json({ error: "Could not reach WhatsApp Cloud API. The message was not confirmed as sent." }, { status: 502 });
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result?.messages?.[0]?.id) {
    await supabase.from("messages").update({ delivery_status: "failed" }).eq("id", pending.data.id);
    return NextResponse.json({ error: result?.error?.message || "WhatsApp rejected the message." }, { status: 502 });
  }
  const saved = await supabase.from("messages").update({
    external_message_id: result.messages[0].id, delivery_status: "sent"
  }).eq("id", pending.data.id);
  if (saved.error) return NextResponse.json({ error: "WhatsApp accepted the message, but the admin log could not be updated. Check webhook delivery status." }, { status: 502 });
  await supabase.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", id);
  return NextResponse.json({ ok: true, messageId: result.messages[0].id });
}
