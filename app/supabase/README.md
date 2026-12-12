# Legacy application-local Supabase files

The production repository now uses the repository-level `/supabase/migrations`
directory as the canonical source for database migrations.

This `app/supabase/migrations` directory is retained as a historical archive of
the earlier application layout. Do not apply migrations from this directory
independently: several files are historical copies, and applying them out of
order can duplicate or conflict with the canonical migration history.

For current schema changes:
1. Add a migration under `/supabase/migrations`.
2. Review its ordering against the live Supabase migration history.
3. Apply it only after checking the target environment.
4. Keep this directory unchanged unless a deliberate archive cleanup is approved.
