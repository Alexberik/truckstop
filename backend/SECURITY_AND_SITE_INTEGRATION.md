# Security and site integration plan

## Trust boundaries
1. The GitHub Pages storefront is public and untrusted.
2. The Vercel server/API is the only application layer allowed to use the Supabase service-role key.
3. Supabase Auth protects the owner dashboard.
4. PostgreSQL RLS is enabled on every operational table. Initial policies grant authenticated access only when `public.is_owner()` is true.
5. The service-role key bypasses RLS; therefore every server route using it must authenticate the owner or deliberately expose a small, read-only public projection.

## Owner bootstrap
1. Create a Supabase project in the owner's account and select a region suitable for the business.
2. Apply the migration in a test project first.
3. Create the owner's user through Supabase Auth.
4. In the Supabase SQL editor, set the matching profile to owner:
   `insert into public.user_profiles (id, display_name, is_owner) values ('AUTH_USER_UUID', 'Owner', true) on conflict (id) do update set is_owner = true;`
5. Disable public sign-up in Supabase Auth after the owner account is created. Use invite-only access if staff accounts are added later.

## Website connection — safe rollout
Phase A: keep `data/catalog.json` as the live source while importing and reconciling records. Do not switch the storefront to a partially populated database.
Phase B: create a Vercel server endpoint (for example `/api/catalog`) that returns only public fields: legacy catalog ID, SKU, localized names, public description, price, currency, stock availability flag, voltage, compatibility and approved image URLs.
Phase C: update `assets/app.js` to use the endpoint with a temporary JSON fallback. Never put service-role credentials in `assets/app.js`.
Phase D: compare the API response against `data/catalog.json` in shadow mode. Check every product ID, price, voltage, brand filter and localized specification.
Phase E: switch the storefront only after parity tests pass; keep rollback to the JSON file for one release.
Phase F: move stock status to a server-calculated availability value. Do not publish exact quantities unless the owner explicitly chooses to.

## Required API safeguards
- Use HTTPS.
- Validate every request body with a schema.
- Apply rate limits to public endpoints.
- Verify Meta webhook signatures and deduplicate webhook event IDs.
- Use idempotency keys for order creation and stock operations.
- Use database transactions and row locks for reservations/sales.
- Keep secrets in Vercel encrypted environment variables.
- Do not log access tokens, full payment credentials or unnecessary personal data.
- Record price, inventory, order and approval changes in audit logs.
- Require owner approval for price changes, procurement, refunds and non-standard outbound messages.

## Known implementation gap
This migration defines the initial data model and owner-only access policies. It does not yet implement atomic stock posting, order workflows, public catalog API, dashboard UI, WhatsApp/email/Facebook/Instagram integrations or exchange-rate ingestion. Those are subsequent sprint deliverables.


## First-sprint hardening (2026-11-30)
The initial schema migration is followed by
`supabase/migrations/202611300002_owner_read_only.sql`. Apply migrations in
numeric order. The second migration removes the broad `owner_all` policies and
grants authenticated owner sessions SELECT-only access to operational tables.
All writes must go through server-side routes after verifying the owner JWT.
The server may then use the service-role key for validated transactional writes.
This is deliberate: RLS must not allow browser JavaScript to alter stock,
prices, orders or audit history directly.

The service-role key bypasses RLS. Never expose it in `NEXT_PUBLIC_*` variables,
static files, browser bundles, GitHub Actions logs or client-side source maps.
