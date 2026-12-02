# TRUCK STOP Platform V2

## Scope
- SHOP: existing storefront and product catalogue.
- TRUCKS: model catalogue plus owner-published truck/trailer listings; Georgia-only marketplace in v1.
- JOBS: owner-published vacancies across transport, logistics, warehouse, forklift and service.
- TRUCK STOP HUB: articles, navigation resources, tachograph information, road services and browser-side calculators.
- Languages: EN / RU / KA.
- Public: GitHub Pages. Admin: Next.js/Vercel. Data/auth: Supabase.

## Routes
- /trucks/ and /ru/trucks/, /ka/trucks/
- /jobs/ and /ru/jobs/, /ka/jobs/
- /hub/ and /ru/hub/, /ka/hub/
- Existing /journal/{lang}/tachograph-guide/ remains available.

## Publishing
Supabase is the source of truth. Only owner-approved records are exported to public JSON/static pages. Never expose service-role credentials in static assets. Listings/jobs need publication, verification and expiry dates. Sold/expired content is excluded from exports.

## Data model
See migration 202612020010_truckstop_platform_content.sql. Models and listings are separate entities. Vehicle listings are constrained to country_code=GE. Translations are JSONB keyed by en/ru/ka.

## Rollout
1. Apply migrations after existing migrations 001-009.
2. Verify RLS for owner and anonymous sessions.
3. Add admin CRUD forms and media upload.
4. Add authenticated publishing endpoint to export only published rows.
5. GitHub Actions validates and deploys static pages after preview.
6. Verify languages, SEO, accessibility, mobile and rollback.
