# RestroPilot — Branding & Storage Architecture

## Storage Bucket

- **Bucket ID:** `restaurant-assets`
- **Visibility:** Private (`public = false`)
- **Max Object Size:** 5 MB (`5242880` bytes) at bucket level; 2 MB enforced in client/service validation for logos and 5 MB for cover images.
- **Allowed MIME Types:** `image/jpeg`, `image/png`, `image/webp` (SVG and executable files are rejected).

## Tenant-Scoped Object Paths

All branding objects are stored under:

```text
<restaurant_id>/branding/<type>-<generated_uuid>.<ext>
```

All menu photography objects are stored under:

```text
<restaurant_id>/menu/categories/<generated_uuid>.<ext>
<restaurant_id>/menu/items/<generated_uuid>.<ext>
```

## Row Level Security (`storage.objects`)

- **Branding (`<restaurant_id>/branding/*`):** `SELECT` permitted for active `RESTAURANT_ADMIN` or `MANAGER` members; `INSERT / UPDATE / DELETE` permitted only for active `RESTAURANT_ADMIN` members.
- **Menu (`<restaurant_id>/menu/(categories|items)/*`):** `SELECT` permitted for active members with `menu.read`; `INSERT / UPDATE / DELETE` permitted for active members with `menu.manage` (`RESTAURANT_ADMIN` and `MANAGER`). Path traversal (`..`) is blocked.
- Cross-tenant reads, uploads, and deletions are denied at the database/storage policy layer.

## Safe Asset Replacement & Delivery

1. Upload the new generated asset to `restaurant-assets`.
2. Persist the new storage path in `restaurant_settings` (`logo_path` or `cover_path`) via `update_restaurant_branding`.
3. Only after the RPC succeeds, delete the previous object path to avoid orphaned or broken references on failure.
4. Admin previews use short-lived **signed URLs** (`createSignedUrl`).
5. **Future Public Delivery Strategy:** When the Customer Digital Menu is published in a later phase, public menu branding will be served either via a dedicated Edge Function / CDN proxy that verifies `restaurants.status = 'ACTIVE'` or via a separate sanitized public-read derivative bucket populated only for published assets.
