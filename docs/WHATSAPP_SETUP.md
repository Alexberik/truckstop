# Truck Stop — WhatsApp Cloud API setup

The admin inbox supports WhatsApp Cloud API inbound webhooks and owner replies. It does not use WhatsApp Web automation or store credentials in the database.

## 1. Meta prerequisites

1. Create/select a Meta app at https://developers.facebook.com/ and add the WhatsApp product / WhatsApp Business Platform.
2. Connect a WhatsApp Business Account and a phone number. For initial testing, Meta's test number is sufficient.
3. In WhatsApp > API Setup, copy the **Phone number ID** (not the visible phone number).
4. Create a long-lived System User access token with the permissions required by your WhatsApp app, including `whatsapp_business_messaging`. Keep the token private.
5. Copy the app secret from Meta App Settings > Basic.
6. Choose a strong random webhook verify token. This is a secret string you choose yourself; it is not the Meta access token.

Official Meta overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview

## 2. Vercel environment variables

In the Vercel project settings, add the following variables to **Preview and Production** as appropriate:

- `SUPABASE_SERVICE_ROLE_KEY` — Supabase Project Settings > API > service_role key. Server-side only; never expose it in browser code.
- `WHATSAPP_APP_SECRET` — Meta app secret.
- `WHATSAPP_VERIFY_TOKEN` — the strong random verify token you chose.
- `WHATSAPP_ACCESS_TOKEN` — long-lived System User token.
- `WHATSAPP_PHONE_NUMBER_ID` — Meta Phone number ID.
- `WHATSAPP_GRAPH_API_VERSION` — currently pinned to `v27.0`; update only after checking Meta's supported versions.

Never put any of these in `NEXT_PUBLIC_*` variables, source code, SQL, GitHub issues or screenshots. Redeploy after adding or changing environment variables.

## 3. Register the webhook in Meta

After the Vercel deployment is live, set Callback URL to:

`https://YOUR-ADMIN-DOMAIN/api/webhooks/whatsapp`

Set Verify Token to the exact value of `WHATSAPP_VERIFY_TOKEN`. Subscribe to the WhatsApp webhook field `messages` (this field carries inbound messages and message delivery statuses). Meta will perform a GET challenge; the endpoint validates the token and returns the challenge.

The POST handler validates `X-Hub-Signature-256` against the raw request body using `WHATSAPP_APP_SECRET`. Invalid signatures are rejected. Duplicate inbound message IDs are ignored.

Official Meta webhook guide: https://developers.facebook.com/docs/graph-api/webhooks/getting-started

## 4. Enable the channel in Truck Stop Admin

Open Dashboard > Inbox, enter the Phone number ID and display name, then save. The channel is enabled only when the matching Phone number ID and required server environment variables are present.

## 5. Test safely

1. Use a Meta test recipient first.
2. Send a WhatsApp message from the test recipient to the configured business number.
3. Confirm the inbound message appears in the Inbox.
4. Reply from the admin inbox and confirm delivery status updates.

The first release sends text replies only, and only inside WhatsApp's customer-service window. Outside that window, an approved message template is required; template sending is not included yet. Media is recorded as an attachment placeholder/metadata; downloading and displaying media is a later step.

## Operational notes

- The webhook requires `SUPABASE_SERVICE_ROLE_KEY` because Meta cannot authenticate as the owner. This key is used only in the server route with session persistence disabled.
- The owner-facing send/configuration routes use the signed-in Supabase session and owner profile checks.
- No live WhatsApp connection is claimed until Meta credentials are configured and a real test message is received and sent.
