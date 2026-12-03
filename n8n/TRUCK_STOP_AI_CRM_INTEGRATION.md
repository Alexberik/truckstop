# TRUCK STOP AI ↔ CRM integration

## Current boundary

The n8n integration is split into two server endpoints:

- `POST /api/integrations/n8n/context` — signed, read-only context lookups.
- `POST /api/integrations/n8n/proposals` — signed proposal creation only.

Both use the server-only `N8N_PROPOSAL_HMAC_SECRET`. Requests are timestamped and signatures expire after five minutes. Never put the Supabase service-role key in browser code or send it to an AI model.

An agent must exist in `public.ai_agents` with `enabled = true`. Keep agents disabled until the operator has applied the integration SQL, configured Vercel environment variables, completed the SSO/custom-domain decision, and tested the flow.

## Request signature

Sign the exact raw UTF-8 JSON body:

```text
HMAC-SHA256(secret, unix_timestamp + "." + raw_body)
```

Send headers:

- `Content-Type: application/json`
- `x-truckstop-timestamp: <10-digit Unix seconds>`
- `x-truckstop-signature: sha256=<lowercase hex digest>`

Use a new timestamp and signature for every request. Do not re-serialize the body after signing.

## Read-only context operations

Every body includes `agent_key`.

### Find a customer by name or contact

```json
{"agent_key":"sales","operation":"customer.search","query":"driver@example.com"}
```

### Load customer profile, consent and recent linked orders

```json
{"agent_key":"sales","operation":"customer.get","customer_id":"<customer-uuid>"}
```

### Load an order and its line items

```json
{"agent_key":"orders","operation":"order.get","order_number":1001}
```

### Find products by SKU or translated name

```json
{"agent_key":"sales","operation":"product.search","query":"phone holder"}
```

### Find stock at or below minimum

```json
{"agent_key":"warehouse","operation":"inventory.low_stock"}
```

All context operations are read-only and capped. Do not send customer contact details to unrelated tools or external model providers without a lawful basis and configured data-processing controls.

## Create a proposal

`POST /api/integrations/n8n/proposals` accepts allowlisted action types only. The proposal is saved as `pending` and appears in the owner approval queue. Approval/rejection does not execute the action.

Example:

```json
{
  "agent_key": "sales",
  "action_type": "customer.reply.draft",
  "target_type": "customer",
  "target_id": "<customer-uuid>",
  "payload": {
    "channel": "whatsapp",
    "language": "ru",
    "message_draft": "Здравствуйте! Подскажите, какая модель грузовика?"
  },
  "expires_at": "2026-12-03T18:00:00Z"
}
```

Add `Idempotency-Key` with a fresh random value (8–128 characters) and sign the exact body. Reusing the key with the same body returns the original proposal; reusing it with different content is rejected.

## Execution remains a separate future milestone

Do not connect approval to an automatic side effect yet. Before enabling execution, implement an allowlisted executor with payload schemas, owner-approved status checks, idempotency, replay protection, audit logging, retry limits, and reconciliation/rollback procedures. Message sending, order status changes, price updates, inventory changes, refunds and purchases must remain disabled until each action has its own tested executor.
