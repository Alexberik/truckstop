# Supabase setup — Truck Stop AI Business OS

Target project: `gbuenqfizxkqwnzopecp`

Dashboard: https://supabase.com/dashboard/project/gbuenqfizxkqwnzopecp

## Apply migrations

The repository contains ordered migrations:

1. `202611300001_initial_schema.sql` — core catalog, owner profile, CRM, orders, inventory, purchasing, currencies, AI proposals and audit log.
2. `202611300002_owner_read_only.sql` — owner browser sessions are SELECT-only; no browser writes to operational data.
3. `202611300003_transactional_inventory.sql` — idempotent, row-locked inventory adjustment and reservation RPCs; executable by service_role only.

Open Supabase Dashboard → SQL Editor, paste and run each migration in order. The migrations are committed to GitHub but are **not automatically applied** by GitHub or Vercel. Confirm each query succeeds before continuing.

## Create the single owner account

1. Open Authentication → Users → Add user.
2. Create the owner's account with a strong password.
3. Copy the resulting Auth user UUID.
4. In SQL Editor, run the following with the actual UUID and display name:

```sql
insert into public.user_profiles (id, display_name, is_owner)
values ('AUTH_USER_UUID', 'Truck Stop Owner', true)
on conflict (id) do update
set display_name = excluded.display_name, is_owner = true;
```

5. Disable public sign-ups in Authentication settings. Use password reset / secure email flow if needed.
6. Do not add staff accounts in this first release.

## Vercel environment variables

Vercel project: `truck-stop-admin`, root directory: `admin`.

Already configured:
- `NEXT_PUBLIC_SUPABASE_URL=https://gbuenqfizxkqwnzopecp.supabase.co`

Still required in Vercel → Settings → Environment Variables:
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable/anon key; this is public by design but still belongs in Vercel config.
- `SUPABASE_SERVICE_ROLE_KEY` — server-only secret. Never prefix with `NEXT_PUBLIC_`. Never put it in GitHub, static website files or browser code.

Do not send the service-role key in chat. Paste it directly into Vercel's encrypted Environment Variables UI. The admin dashboard can be smoke-tested for sign-in after the public key is configured. Server-side write endpoints will be added only after owner auth and the database migration are verified.

## Security model

- Browser uses the public anon/publishable key and the owner's Supabase Auth session.
- RLS allows the owner to read operational tables.
- Browser-side writes are denied by policy.
- Trusted server routes must call `auth.getUser()` and verify `user_profiles.is_owner = true` before using the service-role key.
- Service-role credentials bypass RLS and must remain server-only.
- Inventory changes must use transactional RPCs, an idempotency key and audit trail.

## Current deployment boundary

The public GitHub Pages storefront remains unchanged and continues to use `data/catalog.json`.
The Vercel admin is a separate application rooted at `admin/`. Do not switch public product data to Supabase until catalog parity, access controls, backup/restore and rollback have been tested.
