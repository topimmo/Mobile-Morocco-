# Legacy FastAPI prototype — not for production

This directory is a dormant prototype and is not part of the deployed React/Vite
application. The production frontend authenticates and accesses data through
Supabase; it does not call this FastAPI server.

Important:
- Do not deploy or expose this prototype.
- Its user and advertisement routes contain in-memory mock records and demo
  credentials and are not connected to the production database.
- The current directory is incomplete: the entry point imports a `core`
  package and route modules that are not present here.
- Do not use its tokens, users, payment flows, or API responses for real
  accounts, billing, or authorization.

If a separate API is required later, rebuild it as a separately reviewed
service using Supabase JWT verification, persistent storage, strict
authorization, secret-only server configuration, rate limiting, and tests.
