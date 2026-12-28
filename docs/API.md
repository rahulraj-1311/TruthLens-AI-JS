# TruthLens API

Use `http://127.0.0.1:4173/api` locally or `https://truthlens-ai-js.vercel.app/api` on the public site. All mutating requests use JSON with Content-Type: application/json. Authentication uses the HttpOnly truthlens_session cookie returned by registration/login. Guest endpoints do not require a cookie. Application errors generally use `{ "error": "message" }`. Clients should also handle non-JSON responses from middleware or the hosting layer.

| Method | Route | Body / purpose | Access |
|---|---|---|---|
| GET | /health | Service status | Public |
| GET | /model | Training metadata and holdout metrics | Public |
| GET | /auth/me | Current user or null | Public |
| POST | /auth/register | name, email, password | Public |
| POST | /auth/login | email, password | Public |
| POST | /auth/logout | {} | Public |
| POST | /analyze | text, optional title/url, save boolean | Public. Saving requires an account |
| POST | /extract | url, public HTTPS only | Local guests allowed. Hosted requires sign-in and an exact EXTRACTION_HOSTS match. Empty hosted list disables extraction. |
| GET | /dashboard | Counts, recent activity and records | User |
| GET | /history | Latest 500 personal results | User |
| GET | /history/:id | Own analysis details | User |
| DELETE | /history/:id | {} deletes own record | User |
| PATCH | /profile | name | User |
| POST | /profile/password | current, password | User |
| POST | /feedback | message, optional analysis_id | User |
| GET | /admin | Accounts, aggregate counts and feedback | Admin |
| PATCH | /admin/users/:id | active boolean | Admin |
| PATCH | /admin/feedback/:id | status of open or reviewed | Admin |

Express loads the JavaScript classifier in the Node.js process. Local startup generates a JWT secret if absent. The Vercel build verifies the approved artifact and builds the UI. Supply a stable server-only signing secret across hosted instances. Check /health for database status and /model for the deployment settings and aggregate evaluation metrics. Both should indicate a non-demo model for this release.

## Client behavior

- A successful session lookup returns an account or an explicit null user. On failed lookups the editor preserves the draft and offers retry. Protected requests without a valid session return 401.
- Analysis requires 20–15,000 characters in the text field. A null report ID means the result was not saved. Never replay a submission automatically after a connectivity interruption.
- The health response reports storage and model readiness. Guarded Preview reports `db.previewVerified` after identity and connectivity checks. Hosted GET requests may initialize storage and update rate-limit counters.
- The Dashboard returns per-label totals, daily counts for the most recent seven calendar days and up to five recent reports. History summaries omit full article text. The individual report endpoint requires ownership.

## Storage

- users(id, name, email, password_hash, role, active, created_at)
- sessions(id, user_id, expires_at)
- analyses(id, user_id, title, text, source_url, label, confidence, details, created_at)
- feedback(id, user_id, analysis_id, message, status, created_at)
- rate_limits(key, expires_at, hits)

The server scopes saved records to the authenticated user and checks ownership before linking feedback. It reads administrator privileges from the database. Hosted rate-limit entries contain keyed request counters and expiry times.
