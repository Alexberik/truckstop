# Truck Stop AI Business OS — backend foundation

This folder documents the first backend boundary. The existing storefront remains a static GitHub Pages site.

## Target deployment
- Admin application: Vercel (separate project/root directory to be created after the app scaffold is ready).
- Database, Auth and Storage: Supabase Cloud.
- Automation: n8n in a later phase.
- Currency codes supported by the data model: GEL, USD, EUR.
- Initial access policy: one owner account only.

## Repository boundaries
- `/supabase/migrations`: versioned database schema.
- `/backend`: API contracts, environment template and integration/security notes.
- Existing `/index.html`, `/ru`, `/ka`, `/assets`, `/data/catalog.json`: current public storefront. Do not replace these in this sprint.

## First migration
Apply `supabase/migrations/202611300001_initial_schema.sql` then `supabase/migrations/202611300002_owner_read_only.sql` and finally `supabase/migrations/202611300003_transactional_inventory.sql` to the selected Supabase project only after reviewing them. Apply them in filename order. Test in a disposable project before production. It creates owner-only RLS policies. It does not create an owner user; create the Supabase Auth user first, then insert/update the matching `user_profiles` row with `is_owner = true` using the Supabase SQL editor while signed in as project administrator.

## Important
- Never put `SUPABASE_SERVICE_ROLE_KEY`, OpenAI keys, Meta tokens or email OAuth secrets in browser code or Git.
- The static website must not connect directly to operational tables.
- Public product data will be exposed later through a narrow server endpoint that returns only approved fields.
- Stock changes must be posted through transactional server-side operations and written to `inventory_movements`; do not update balances from AI or browser code directly.
- The migration is a starting schema and requires testing in a disposable Supabase project before production use.


## Selected Supabase project
- Project ref: `gbuenqfizxkqwnzopecp`
- Dashboard: https://supabase.com/dashboard/project/gbuenqfizxkqwnzopecp
- This repository records the project reference only. No database password, API key,
  service-role key or OAuth secret is stored in Git.

## First sprint status
- Existing storefront and catalog remain unchanged.
- Initial schema migration is present.
- Owner read-only RLS hardening migration is present.
- Admin UI, server API, transactional inventory RPCs and live Supabase connection
  are not yet implemented.


## Admin application
- Next.js owner dashboard: `/admin`
- Vercel project: `truck-stop-admin`
- Vercel project ID: `prj_qkLvNEIk2areKjD81widdoqL6Y83`
- Root directory: `admin`
- Git repository: `Alexberik/truckstop`
- Supabase project ref: `gbuenqfizxkqwnzopecp`
- Vercel project environment has the public Supabase URL. The public anon/publishable key and server-only service-role key still need to be added directly in Vercel Settings. Never paste the service-role key into chat or GitHub.
- Setup instructions: `supabase/README.md`.

The first dashboard scaffold includes owner sign-in, protected dashboard routing,
read-only KPI queries and a health endpoint. It is not production-ready until the
SQL migrations are applied, owner Auth user is bootstrapped, Supabase keys are set,
and a successful deployment/build is verified.
