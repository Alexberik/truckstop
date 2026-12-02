import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type WhatsAppMessage = {
  id: string; from: string; timestamp?: string; type?: string;
  text?: { body?: string };
  image?: { id?: string; mime_type?: string; sha256?: string; caption?: string };
  video?: { id?: string; mime_type?: string; sha256?: string; caption?: string };
  audio?: { id?: string; mime_type?: string; sha256?: string; voice?: boolean };
  document?: { id?: string; mime_type?: string; sha256?: string; filename?: string; caption?: string };
  sticker?: { id?: string; mime_type?: string; sha256?: string };
  location?: { latitude?: number; longitude?: number; name?: string; address?: string };
  button?: { text?: string; payload?: string };
};
type WebhookValue = {
  metadata?: { phone_number_id?: string; display_phone_number?: string };
  contacts?: { wa_id?: string; profile?: { name?: string } }[];
  messages?: WhatsAppMessage[];
  statuses?: { id?: string; status?: string; timestamp?: string; errors?: unknown[] }[];
};

function safeEqualHex(a: string, b: string) {
  if (!/^[a-f0-9]{64}$/i.test(a) || !/^[a-f0-9]{64}$/i.test(b)) return false;
  const left = Buffer.from(a, "hex"), right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: NextRequest) {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode"), token = params.get("hub.verify_token"), challenge = params.get("hub.challenge");
  if (!verifyToken) return new NextResponse("Webhook is not configured", { status: 503 });
  if (mode === "subscribe" && token === verifyToken && challenge) {
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(request: NextRequest) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256") || "";
  if (!appSecret) return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  const rawBody = await request.text();
  if (rawBody.length > 1_000_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const received = signature.startsWith("sha256=") ? signature.slice(7) : "";
  if (!safeEqualHex(expected, received)) return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });

  let payload: { object?: string; entry?: { changes?: { field?: string; value?: WebhookValue }[] }[] };
  try { payload = JSON.parse(rawBody); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (payload.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) {
    return NextResponse.json({ received: true, ignored: true });
  }

  try {
    const supabase = createSupabaseAdminClient();
    for (const entry of payload.entry) {
      for (const change of entry.changes || []) {
        if (change.field !== "messages" || !change.value) continue;
        const value = change.value;
        for (const status of value.statuses || []) {
          if (status.id && status.status) {
            const { error } = await supabase.from("messages").update({ delivery_status: status.status }).eq("external_message_id", status.id);
            if (error) throw error;
          }
        }
        const phoneNumberId = value.metadata?.phone_number_id;
        if (!phoneNumberId) continue;
        const { data: channel, error: channelError } = await supabase.from("channels")
          .select("id,enabled").eq("channel_type", "whatsapp")
          .eq("external_account_id", phoneNumberId).maybeSingle();
        if (channelError) throw channelError;
        if (!channel?.enabled) continue;

        for (const message of value.messages || []) {
          if (!message.id || !message.from) continue;
          const from = message.from.replace(/[^0-9]/g, "");
          if (!from) continue;
          const contact = (value.contacts || []).find(x => x.wa_id === message.from);
          const displayName = contact?.profile?.name?.slice(0, 120) || from;
          const lookup = await supabase.from("customer_contacts").select("customer_id")
            .eq("channel_type", "whatsapp").eq("contact_value", from).maybeSingle();
          if (lookup.error) throw lookup.error;
          let customerId = lookup.data?.customer_id as string | undefined;
          if (!customerId) {
            const customer = await supabase.from("customers").insert({ display_name: displayName }).select("id").single();
            if (customer.error) throw customer.error;
            customerId = customer.data.id;
            const contactInsert = await supabase.from("customer_contacts")
              .insert({ customer_id: customerId, channel_type: "whatsapp", contact_value: from });
            if (contactInsert.error?.code === "23505") {
              const retry = await supabase.from("customer_contacts").select("customer_id")
                .eq("channel_type", "whatsapp").eq("contact_value", from).maybeSingle();
              if (retry.error || !retry.data) throw contactInsert.error;
              customerId = retry.data.customer_id;
            } else if (contactInsert.error) throw contactInsert.error;
          } else if (displayName !== from) {
            const updateCustomer = await supabase.from("customers").update({ display_name: displayName }).eq("id", customerId);
            if (updateCustomer.error) throw updateCustomer.error;
          }

          let conversation = await supabase.from("conversations").select("id")
            .eq("channel_id", channel.id).eq("external_thread_id", from).maybeSingle();
          if (conversation.error) throw conversation.error;
          let conversationId = conversation.data?.id as string | undefined;
          if (!conversationId) {
            const created = await supabase.from("conversations").insert({
              customer_id: customerId, channel_id: channel.id, external_thread_id: from,
              status: "open", last_message_at: new Date().toISOString()
            }).select("id").single();
            if (created.error?.code === "23505") {
              const retry = await supabase.from("conversations").select("id")
                .eq("channel_id", channel.id).eq("external_thread_id", from).single();
              if (retry.error) throw retry.error;
              conversationId = retry.data.id;
            } else if (created.error) throw created.error;
            else conversationId = created.data.id;
          }

          const type = message.type || "unknown";
          const media = (message as unknown as Record<string, Record<string, unknown>>)[type];
          const text = type === "text" ? message.text?.body || "" :
            type === "button" ? message.button?.text || "[WhatsApp button]" :
            type === "location" ? `Location: ${message.location?.latitude ?? ""}, ${message.location?.longitude ?? ""}` :
            `[${type}]`;
          const metadata = type === "text" ? [] : [{ type, ...(media || {}), ...(message.location ? { location: message.location } : {}) }];
          const createdAt = message.timestamp && /^\d+$/.test(message.timestamp)
            ? new Date(Number(message.timestamp) * 1000).toISOString() : new Date().toISOString();
          const inserted = await supabase.from("messages").upsert({
            conversation_id: conversationId, external_message_id: message.id,
            direction: "inbound", sender_type: "customer", content: text.slice(0, 10000),
            content_type: type, attachment_metadata: metadata, delivery_status: "received", created_at: createdAt
          }, { onConflict: "conversation_id,external_message_id", ignoreDuplicates: true });
          if (inserted.error) throw inserted.error;
          const updated = await supabase.from("conversations").update({ last_message_at: createdAt, status: "open" }).eq("id", conversationId);
          if (updated.error) throw updated.error;
        }
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("WhatsApp webhook processing failed", error);
    return NextResponse.json({ error: "Webhook processing failed; Meta may retry" }, { status: 500 });
  }
}
