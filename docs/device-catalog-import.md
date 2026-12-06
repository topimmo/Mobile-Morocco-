# Device catalog import (staged rollout)

This feature is a data-layer foundation only. It does not alter the website UI, listing cards, routes, comparison screens, seller workflows, or existing prices/media.

## Data model

- `device_catalog`: canonical phone/computer specifications, with a provider-scoped source identity.
- `device_catalog_sources`: source URL, license and attribution provenance.
- `items.device_catalog_id` and `listings.device_catalog_id`: nullable links, preserving all existing records.

New imports are always `catalog_status=draft` and `verification_status=unverified`. Public read access is limited to records explicitly published and verified by an administrator. Administrative RLS reuses the application's existing `public.is_admin()` function, which checks the authenticated caller's own `profiles.is_admin` value. The migration does not create a second admin helper or broaden the existing function's grants. Sellers do not receive write policies for catalog specifications; seller prices, condition, photos and warranty remain in their existing listing records.

## 1. Apply only to a disposable/staging Supabase branch

Do not apply this migration to production as part of this PR. Create a Supabase development branch or isolated project, then apply:

`supabase/migrations/20261205233000_device_catalog_foundation.sql`

The Supabase project branch creation can incur compute charges. Confirm those charges in the Supabase flow before creating a branch. Do not copy production data into a test environment unless separately authorized.

## 2. Prepare a JSON input file

`scripts/device-catalog.sample.json` is intentionally empty so no unverified sample device or fabricated source attribution is imported by mistake. Add only records whose source identity, record-level license and attribution have been checked. Each device must include:

- `device_type`: phone, laptop, tablet, desktop or component.
- `brand`, `model`, optional `variant`.
- `specifications`: JSON object only.
- `source_provider`, `source_record_id`, `source_url`.
- `license_id` and `attribution_text`.

Never supply a foreign-market retail price as a Moroccan MAD offer. Prices and seller-specific condition/photos belong to `items` / `listings`, not the catalog.

## 3. Validate without writing

Run:

```bash
node --test scripts/device-catalog-import.test.mjs
node scripts/device-catalog-import.mjs --input scripts/device-catalog-validation.sample.json
```

The validation fixture contains one clearly synthetic record using `example.org` and a test-only license marker. It exists only to exercise the dry-run path; it is not real device data and must never be imported with `--apply`. The production import sample remains empty.

The importer defaults to dry-run and validates the entire file before any write. It rejects duplicate provider/source IDs and duplicate normalized canonical device keys within a batch, invalid source URLs, missing license attribution and malformed specifications. Unicode letters and digits are preserved in normalized keys, including Arabic model/brand text. This batch check does not replace a database-wide deduplication review before a pilot.

The GitHub Actions workflow runs these tests and the synthetic dry-run on pull requests affecting the catalog importer and on every push to `main`, using Node.js 20.

## 4. Import only after staging validation

Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in a secure local environment (never commit them, never use a browser/client key), then run:

```bash
node scripts/device-catalog-import.mjs --input ./path/to/approved-batch.json --apply
```

The importer uses provider-scoped identities and `ignore-duplicates` so a rerun does not overwrite existing catalog specifications. Before creating a catalog row, it checks whether the source identity is already linked to a different catalog record and stops without writing if the mapping conflicts. After the source insert, it reads the mapping back and confirms that it points to the expected catalog row; it never treats a silently ignored conflicting insert as success. A failed multi-record run may have completed earlier records; rerun after resolving the reported conflict.

## 5. Acceptance checks before considering production

- Migration succeeds on a disposable staging database.
- RLS: anonymous users cannot read draft/unverified records; published+verified records are readable.
- Non-admin authenticated users cannot insert/update/delete catalog records or sources.
- Admin can review and publish verified records.
- Re-running the same batch does not create duplicates or overwrite existing specifications.
- Existing `items` and `listings` remain intact; both new foreign keys are nullable.
- Existing website UI, mobile layout, desktop layout, account types, seller prices, media and compare flow remain unchanged.
- Test the 50–100 record pilot and produce a duplicate/invalid/source-license report before any larger import.

## Licensing

Keep the software license and data license distinct. For TechAPI, retain the required CC BY-SA 4.0 attribution and comply with share-alike requirements for adapted database content. Do not import a source until its exact record-level license and attribution requirements are confirmed.
