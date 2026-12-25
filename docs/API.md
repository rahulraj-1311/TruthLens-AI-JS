# TruthLens API

Base URL: http://127.0.0.1:4173/api locally, or https://truthlens-ai-js.vercel.app/api when deployed. All mutating requests use JSON with Content-Type: application/json. Authentication uses the HttpOnly truthlens_session cookie returned by registration/login. Guest endpoints do not require a cookie. Errors use { "error": "message" }.

| Method | Route | Body / purpose | Access |
|---|---|---|---|
| GET | /health | Service status | Public |
| GET | /model | Training metadata and holdout metrics | Public |
| GET | /auth/me | Current user or null | Public |
| POST | /auth/register | name, email, password | Public |
| POST | /auth/login | email, password | Public |
| POST | /auth/logout | {} | Public |
| POST | /analyze | text, optional title/url, save boolean | Public; saving needs account |
| POST | /extract | url, public HTTPS only | Local only; hosted mode returns 403 with instructions to paste article text |
| GET | /dashboard | Counts, recent activity and records | User |
| GET | /history | Latest 500 personal results | User |
| GET | /history/:id | Own analysis details | User |
| DELETE | /history/:id | {} ; deletes own record | User |
| PATCH | /profile | name | User |
| POST | /profile/password | current, password | User |
| POST | /feedback | message, optional analysis_id | User |
| GET | /admin | Accounts, aggregate counts and feedback | Admin |
| PATCH | /admin/users/:id | active boolean | Admin |
| PATCH | /admin/feedback/:id | status: open or reviewed | Admin |

The native JavaScript ML component is imported directly by Express. It runs inside the same Node.js process and exposes no separate network service. On local startup, the JSON model is loaded and the JWT signing secret is generated if not configured. The Vercel build trains the hosted demonstration model; the cloud JWT secret is supplied through environment variables and remains stable across function instances. The frontend never receives the secret. Hosted /health checks the database and /model reports the deployment mode.

Database tables:
- users(id, name, email, password_hash, role, active, created_at)
- sessions(id, user_id, expires_at)
- analyses(id, user_id, title, text, source_url, label, confidence, details, created_at)
- feedback(id, user_id, analysis_id, message, status, created_at)

Schema foreign keys and explicitly scoped, transactional server operations protect references; ownership checks scope saved records to the authenticated user. Hosted rate_limits stores only keyed request counters and expiry times. Admin privilege is loaded from the database, not from client input.
