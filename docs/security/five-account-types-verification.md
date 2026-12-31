# Five account types — security and workflow verification

The five public account types map to legacy roles as follows:

| Public account type | Legacy role |
| --- | --- |
| repair_shop | merchant |
| seller | merchant |
| technician | agent |
| advertiser | user |
| visitor | user |

The database migration derives the legacy role on profile INSERT and prevents an owner from changing their own account type or privilege fields. Invalid account types are normalized to visitor.

The CI workflow runs the migrations against an isolated PostgreSQL service with a minimal Supabase-compatible auth schema. It tests forged roles, privilege-field injection, owner policy allow/deny cases, and draft-only advertiser campaign insertion. It does not connect to or modify production.

Before deploying to production, run the complete application E2E matrix with real registration flows for all five account types, including confirmation-required signup, account switching, and mobile navigation. Admin policies and existing public-read policies remain separate and are not replaced by these owner policies.
