# Truck Stop Business OS — Supabase setup

Project: `gbuenqfizxkqwnzopecp`

## 1. Apply migrations in order

Open the [Supabase SQL Editor](https://supabase.com/dashboard/project/gbuenqfizxkqwnzopecp/sql/new) and run these repository files in this exact order:

1. `supabase/migrations/202611300001_initial_schema.sql`
2. `supabase/migrations/202611300002_owner_read_only.sql`
3. `supabase/migrations/202611300003_transactional_inventory.sql`
4. `supabase/migrations/202612010003_stage_legacy_catalog.sql`
5. `supabase/migrations/202612010004_auth_profile_bootstrap.sql`

Migration 3 adds idempotency fields and service-role-only transactional inventory RPCs. It is required by the inventory workflow foundation. The catalog import creates 31 product records as hidden drafts. It does not change the public storefront or infer warehouse quantities.

Each migration should be run once, in order. If a migration reports an error, stop and resolve it before running later migrations.

## 2. Grant owner access to the existing account

In Supabase SQL Editor, first identify the account:

```sql
select id, email, created_at from auth.users order by created_at desc;
```

Confirm the exact email belonging to the Truck Stop owner account. Then run the bootstrap statement from the end of migration `202612010004_auth_profile_bootstrap.sql`, replacing `YOUR_SUPABASE_LOGIN_EMAIL` with that exact email.

The trigger only creates profiles with `is_owner = false` for future accounts. It never grants owner rights automatically.

## 3. Vercel environment

The Vercel project `truck-stop-admin` has:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase publishable key)

Both are configured for Production, Preview and Development. Never add the Supabase `service_role` or secret key to a `NEXT_PUBLIC_*` variable or browser bundle.

## 4. Verify

After applying all five migrations and granting owner access, open the Vercel preview and sign in. Product catalog, inventory, orders and inbox pages are read-only at this stage. Transactional inventory RPCs are server-only primitives; this migration does not expose browser write access. Operational writes and integrations remain approval-gated and are not enabled by these migrations.
