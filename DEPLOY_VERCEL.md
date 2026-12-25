# TruthLens AI release checklist

The target project uses a Vercel Node.js function and Turso Cloud. The existing public address is [truthlens-ai-js.vercel.app](https://truthlens-ai-js.vercel.app/). This guide makes no claim about which revision currently serves that address.

## 1. Verify the release checkout

Work from the repository root on Node.js 24.x with npm. Keep the approved model tracked. Do not run training during installation or deployment.

```powershell
git status --short --untracked-files=all
git ls-files --error-unmatch ml-model/artifacts/model.json
Get-FileHash ml-model/artifacts/model.json -Algorithm SHA256
npm.cmd ci
npm.cmd run build:vercel
node --test tests/api.test.js tests/hosted.test.js tests/extract.test.js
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
| APP_ORIGIN | Exact HTTPS origin, e.g. `https://truthlens-ai-js.vercel.app`, without a path, query or fragment |
| EXTRACTION_HOSTS | Optional comma-separated exact public hostnames. Leave empty for disabled hosted extraction |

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

Only create or promote deployments with release approval. Use isolated credentials and a temporary account in preview.

1. Check `GET /api/health` for ready database and ML status, hosted mode, Turso Cloud storage, `ml.demo === false` and the intended extraction flag.
2. Check `GET /api/model` for `demo === false`, selected Logistic Regression, 29,324 training examples, 9,775 evaluation examples and both recorded scores. Compare with the [README](README.md). Verify the bundled artifact hash if the build output is available.
3. Refresh /login, /model, /about and a saved report URL. Check imagery, dark and light themes, mobile navigation, charts, error messages and authentication redirects.
4. In preview, register, save an analysis, open history, submit feedback and sign out. Check cross-account denial with a second temporary account. Verify the hosted cookie attributes without copying its value.
5. Treat missing assets, unexpected demo mode, an incorrect database, broken authorization or failed API health as release blockers. Correct configuration or return to the previous verified deployment with release approval. Preserve the database.
6. After an approved production release, repeat read-only health, model, routing and asset checks. Do not use production customer records as test fixtures.

## Administrator access

Use the operator commands only with explicit permission and an independently verified account owner. The app does not verify email ownership. Local administration uses `npm.cmd run admin -- your-registered-email`. The separate `npm.cmd run admin:cloud -- your-registered-email` command writes to the database selected by your server environment. Verify the target and account first. Sign out and back in to refresh the interface.

## Troubleshooting

- A 503 on startup can indicate missing Turso credentials, a short JWT secret, an invalid host or an unreadable model. Check sanitized server diagnostics.
- For 403 responses check exact origins, authentication and extraction settings. For 429 responses wait for the rate window to reset.
- Static HTML alone cannot run the API. Check the root directory, rewrites and function packaging if API routes return HTML.
- The local hosted test uses two app instances sharing file-backed libSQL. Live provider connectivity, quotas and the packaged function require separate verification.
