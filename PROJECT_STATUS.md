# TruthLens AI JavaScript v2.1.0 — Vercel/cloud upgrade
- Existing React interface and native JavaScript classifier retained; online labels/privacy notice and API failures clarified.
- Local Node/SQLite remains available on loopback. Hosted Express function uses server-side libSQL HTTP/Turso database, automatic idempotent schema setup, durable sessions, scoped access, conditional/transactional database operations, and a shared hashed-IP rate limiter.
- Hosted cookies use Secure, HttpOnly, SameSite=Strict; a stable unique server secret and configured HTTPS origins are required. Cloud extraction is disabled so the demo cannot be used as a general-purpose website-fetching proxy; local extraction now uses patched parse5.
- Production Vercel output directory, model training and API/SPA routes are defined in vercel.json. Model trained on synthetic demonstration data; no real-world accuracy claim.
- Local data is not automatically migrated. Hosting setup requires the user's Turso database credentials and Vercel configuration.
- Tests and actual deployment verification instructions: DEPLOY_VERCEL.md. See the validation results in the accompanying release response. Live cloud deployment has not been performed.

## Local release verification
- Node 24.24.0: frontend production build and synthetic model training succeeded. Vite emitted only a nonblocking large-bundle warning.
- All 20 automated test checks passed, including two separate hosted-mode app instances using the official libSQL SDK with a shared temporary file; model inference, registration/login, shared session persistence, per-account history, admin access, secure cookies, same-origin checks, and persistent rate limiting were verified.
- npm audit --omit=dev reported 0 known dependency vulnerabilities at validation time.
- Vercel routing utilities validated the rewritten API and SPA routes. The installed Vercel Node builder produced a Node 24 function bundle and included both model.json and demo.json.
- A browser UI smoke test could not be repeated because the browser executable was unavailable in this environment. The React build and HTTP API flows passed.
- No actual Turso credentials or Vercel account were available: the live cloud connection and deployed website remain to be tested by the owner.
