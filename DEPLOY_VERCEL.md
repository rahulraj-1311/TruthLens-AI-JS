# TruthLens AI release checklist

[TruthLens AI Motion Edition](https://truthlens-ai-js.vercel.app/) runs as static Vite assets and a Vercel Node function backed by Turso Cloud. See [release status](PROJECT_STATUS.md) for the verified revision and test scope. This is a runbook for approved operations. Documentation review needs no deployment.

## 1. Verify the release checkout

Work from the repository root on Node.js 24.x with npm. Keep the approved model tracked. Do not run training during installation or deployment.

```powershell
git status --short --untracked-files=all
git ls-files --error-unmatch ml-model/artifacts/model.json
Get-FileHash ml-model/artifacts/model.json -Algorithm SHA256
npm.cmd ci
npm.cmd run build:vercel
node --test tests/api.test.js tests/hosted.test.js tests/extract.test.js tests/preview.test.js
git diff --check
```

- Expected SHA-256 is `5A002C7A734C4A954551A56F0E920A90831023E0CA489922BEB59D431758F919`. The Vercel build verifies these bytes before invoking Vite. If verification fails, stop and restore the approved file from a trusted revision. Do not regenerate it.
- Review the proposed file list, including previously untracked UI modules, public assets and `scripts/verify-model.js`. Exclude secrets, raw data, local databases, test output, node_modules and frontend/dist. Check staged paths again before any approved commit.
- Confirm every public image is copied into frontend/dist. The model belongs in the function bundle only. The UI must never receive the artifact or credentials.
- On Windows, local libSQL file cleanup can be deferred after a successful test. Check the process exit code and failed test count separately.

## 2. Configure the intended environment

Keep the existing production database and stable signing secret for an upgrade. Use a separate database, signing secret and origin for preview testing. Local SQLite accounts and history do not migrate automatically. The server initializes missing tables on first database use.

| Server setting | Expected value |
| --- | --- |
| TURSO_DATABASE_URL | Intended Turso database endpoint using libsql:// or HTTPS |
| TURSO_AUTH_TOKEN | Database-specific token with read and write access |
| JWT_SECRET | Stable, high-entropy random secret of at least 32 bytes |
| PREVIEW_DATABASE_PIN | Sensitive Preview-only fingerprint scoped independently to each protected branch. Exclude from Production. |
| APP_ORIGIN | Exact HTTPS origin, e.g. `https://truthlens-ai-js.vercel.app`, without a path, query or fragment |
| EXTRACTION_HOSTS | Optional comma-separated exact public hostnames. Leave empty for disabled hosted extraction |

### Keep Preview isolated

Use separate Preview and Production entries for the database endpoint, database-specific token and signing secret. Keep the public origin and approved extraction hosts in Production. The verified Preview relied on platform HTTPS host metadata and left extraction disabled. Keep Vercel system metadata and deployment protection enabled.

For `motion-intelligence` and `midnight-intelligence` outside Production, [the database adapter](backend/db.js) requires an exact approved Preview host and the fingerprint of that host and its matching token. Preview with missing branch metadata also requires a pin. Other named branches do not inherit this check automatically. Verify coverage before enabling any additional Preview branch.

1. Establish the Preview endpoint and database-specific token independently in the provider dashboard. Confirm the target differs from Production. Use the existing [identity helper](backend/preview-identity.js) with trusted inputs in a private environment. Never generate trust from the deployment's own environment values.
2. Set the sensitive fingerprint on the intended Preview branch only. Check for unscoped pins and conflicting URL, token or signing secret overrides. Do not print credentials or fingerprints. Scope metadata alone cannot establish hidden values or token privileges.
3. A missing or mismatched identity stops client initialization. A read probe must succeed before schema setup and rate-limit writes. The read probe establishes connectivity. The independent host and token check establishes Preview identity. Production uses its own scoped credentials and does not report the Preview flag.

Scope values to the intended environment in Vercel. Use the server environment for credentials. Keep them out of Git, screenshots, logs and VITE_ variables. The origin and platform host settings affect request validation. Changing the signing secret invalidates existing cookies.

Hosted extraction additionally requires sign-in. Specify hostnames without paths, wildcards or schemes. Maintain the restrictions on DNS, public HTTPS, redirects, response types and size. A site can still deny access. Pasting permitted article text remains available.

## 3. Check Vercel settings

| Option | Repository configuration |
| --- | --- |
| Root | Repository root |
| Runtime | Node.js 24.x as declared in package.json |
| Install | npm ci |
| Build | npm run build:vercel |
| Static output | frontend/dist |
| Function | api/handler.js, maxDuration 30 seconds |
| API routing | /api/* via the handler rewrite |
| Browser routes | index.html rewrites including /history/:id |

Keep the includeFiles rule in vercel.json for `ml-model/artifacts/model.json` and `ml-model/data/demo.json`. An existing hosted fallback can train synthetic data in memory if the artifact is absent from the runtime bundle. The checksum gate protects build inputs. Inspect the function bundle and verify runtime model metadata as separate release checks. Never accept a demo fallback for this release.

## 4. Verify an authorized preview before production

Confirm the project, exact source revision, Preview target and protection on the generated URL. A clean, signed-out request must encounter Vercel authentication. Stop on an unexpected target or public access. Never use production customer data for verification.

Hosted API requests, including health checks, can initialize missing database objects and update rate-limit counters. Obtain authorization for these routine writes before making requests. The Preview guard must succeed before application test writes.

1. Check `GET /api/health` for ready database and ML status, hosted mode, Turso Cloud storage, `ml.demo === false`, the intended extraction flag and `db.previewVerified === true`. Stop on any mismatch before creating temporary accounts.
2. Check `GET /api/model` for `demo === false`, selected Logistic Regression, 29,324 training examples, 9,775 evaluation examples and both recorded scores. Compare with the [README](README.md). Verify the bundled artifact hash if the build output is available.
3. Refresh /login, /model, /about and a saved report URL. Check imagery, dark and light themes, mobile navigation, charts, error messages and authentication redirects.
4. In preview, register, save an analysis, open history, submit feedback and sign out. Check cross-account denial with a second temporary account. Verify the hosted cookie attributes without copying its value.
5. Treat missing assets, unexpected demo mode, an incorrect database, broken authorization or failed API health as release blockers. Correct configuration or return to the previous verified deployment with release approval. Preserve the database.
6. Remove authorized test reports, sign out and revoke temporary automation access. Confirm protection is still enforced. The application lacks self-service account deletion. Record any remaining synthetic records without exposing identifiers.

## 5. Prepare recovery and release

1. Record the active Production deployment and Git revision, confirm it serves the expected domain and verify rollback access. Verify the production database identity with the owner. Never infer it from a healthy connection alone.
2. Obtain a current provider export with owner approval. Keep backups in encrypted, access-controlled storage outside Git, the web root and build artifacts. Record the provider recovery point if available. A filesystem timestamp alone does not identify the server snapshot time.
3. For a standalone SQLite export, confirm no required journal or WAL files are missing. Compute a private checksum. Open the file read-only with query-only mode. Use immutable mode only for a static standalone file. Require `PRAGMA quick_check` and `PRAGMA integrity_check` to return `ok`, `PRAGMA foreign_key_check` to return no rows and the expected tables and indexes to match. Recheck the checksum and timestamps. Record pass/fail summaries only.
4. After approval, review the exact diff and merge only the accepted release into `main`. Allow one Git-triggered build with Production configuration. Avoid a second manual deployment or promotion of a Preview artifact. Confirm the new deployment is READY, the alias is unchanged, the build log confirms model verification and the deployed assets match the reviewed build.
5. Check the authorized health and model endpoints, public pages, access denials and sanitized errors. Use clean browser contexts. Obtain separate permission before any production account, analysis, feedback or customer-data test.

## 6. Application rollback and database recovery

**Application regression.** Stop further testing. Record the failing deployment, its predecessor and the observed symptoms. With rollback authorization, select the retained prior deployment that served the public domain in [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback). Confirm domain assignment, prior assets, health, model metadata and error trends. Keep database contents and signing credentials unchanged. Reconcile the source branch separately before another release.

**Confirmed data loss or corruption.** Obtain separate recovery authorization. Validate the backup checksum and provider permissions, then restore into an isolated recovery database using a supported [SQLite import](https://docs.turso.tech/cli/db/create). Check integrity, schema, ownership links, aggregate counts and feedback references privately. Reconcile writes since the recovery point and obtain explicit approval before cutover. Never overwrite the active database for a rehearsal. A structural check alone cannot prove recoverability.

## Administrator access

Use the operator commands only with explicit permission and an independently verified account owner. The app does not verify email ownership. Local administration uses `npm.cmd run admin -- your-registered-email`. The separate `npm.cmd run admin:cloud -- your-registered-email` command writes to the database selected by your server environment. Verify the target and account first. Sign out and back in to refresh the interface.

## Troubleshooting

- A 503 on startup can indicate missing Turso credentials, a short JWT secret, an invalid host or an unreadable model. Check sanitized server diagnostics.
- For 403 responses check exact origins, authentication and extraction settings. For 429 responses wait for the rate window to reset.
- Static HTML alone cannot run the API. Check the root directory, rewrites and function packaging if API routes return HTML.
- The local hosted test uses two app instances sharing file-backed libSQL. Live provider connectivity, quotas and the packaged function require separate verification.
