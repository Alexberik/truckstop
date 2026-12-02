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

## Owner administration
- Vehicle models are managed at /dashboard/models.
- Vehicle listings are managed at /dashboard/vehicles.
- Vacancies are managed at /dashboard/jobs.
- Hub guides are managed at /dashboard/hub.
- Image uploads use public-read, owner-write Supabase Storage buckets vehicle-media and hub-media.
- Publishing exports published and non-expired vehicles/jobs plus published Hub articles to data/vehicles.json, data/jobs.json and data/hub.json.

## Publishing credentials
Configure the server-only Vercel variable GITHUB_CONTENT_TOKEN with a fine-grained GitHub token restricted to this repository and Contents: Read and write. Set GITHUB_PUBLISH_BRANCH=main. Never use a NEXT_PUBLIC_ prefix. Publishing is unavailable until this secret is configured and the migration is applied.

## Publication safeguards
- A public vehicle listing requires a city and at least one photo.
- A public vehicle model requires at least one verified photo.
- A public vacancy requires a source URL and verification date.
- A public Hub guide requires body text, source URLs and a review date.
