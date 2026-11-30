# Backend architecture and API contract (draft)

## Application layout
```
truckstop/
  index.html
  ru/index.html
  ka/index.html
  assets/
  data/catalog.json                 # existing live catalog during migration
  backend/
    README.md
    .env.example
    SECURITY_AND_SITE_INTEGRATION.md
    API_CONTRACT.md
  supabase/
    migrations/
      202611300001_initial_schema.sql
```

A separate Next.js admin app can be added under `admin/` and deployed as a Vercel project with root directory `admin`. Do not point Vercel at the repository root until the admin app exists; the root is the current static GitHub Pages site.

## Initial API contract
- `GET /api/public/catalog?lang=en|ru|ka`: public, read-only, returns only approved active products and public availability.
- `GET /api/admin/products`: owner-authenticated product list.
- `POST /api/admin/products/import`: owner-authenticated import preview; commit requires explicit confirmation.
- `POST /api/admin/inventory/receipts`: owner-authenticated receipt posting; transactional and idempotent.
- `POST /api/admin/inventory/adjustments`: owner-authenticated adjustment with mandatory reason.
- `POST /api/admin/orders`: owner-authenticated order creation; external channel events use a separate verified integration endpoint.
- `POST /api/admin/orders/:id/approve`: owner approval for actions that require it.
- `GET /api/admin/audit-logs`: owner-only audit history.

## Data rules
- SKU is unique and stable.
- Existing static catalog IDs are preserved in `legacy_catalog_id`.
- Money values always carry a currency code.
- GEL is the initial retail currency; USD and EUR are allowed for supplier purchases and recorded costs.
- Exchange rates are timestamped snapshots; never silently rewrite historical order totals.
- Standard markup defaults to 100%, but sale price is stored explicitly and only recalculated through an approved pricing operation.
- Inventory balance is not the source of truth by itself. Each posted change must have an immutable movement record.
- Order item name, SKU, sale price and unit cost are snapshots at order time.
- A product's exact on-hand count is private; public storefront gets only availability.

## Next build steps
1. Test and refine migration in a disposable Supabase project.
2. Create Next.js admin app and Vercel project rooted at `admin/`.
3. Add owner login and protected layout.
4. Build product import preview from current `data/catalog.json`.
5. Add transactional inventory functions and order lifecycle.
6. Add public catalog endpoint and shadow-mode comparison.
