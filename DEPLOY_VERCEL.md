# TruthLens AI JS — fix the live deployment

This update keeps your React interface, JavaScript TF-IDF + Logistic Regression model, accounts, dashboards, history, feedback and administration. The existing public link can stay **https://truthlens-ai-js.vercel.app/**.

The first version was intentionally local-only. Serving frontend/dist alone cannot run the backend or persist account data. This edition sends /api requests to a Vercel Node.js function and stores data in a Turso Cloud database. It still works locally with SQLite.

## 1. Set up the database on the free plan

1. Open the Vercel Marketplace Turso Cloud integration: https://vercel.com/marketplace/tursocloud
2. Choose Install, select the existing Vercel account/team, choose the existing **truthlens-ai-js** project, and create a new SQLite/libSQL database (for example, truthlens-db). Use the free tier, not a paid plan. If your dashboard offers multiple engine options, choose the SQLite/libSQL-compatible database.
3. In the project's Environment Variables, verify the integration supplied `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for **Production**. The token needs read/write permission. If installing manually, use your database connection URL and database-specific read/write token. Never use a public browser key for database access.
4. Do not connect preview deployments to the production database unless you intentionally want shared data; use separate preview credentials or Production only.

The application automatically creates the required tables on its first API request. No database SQL setup is needed. The new cloud database is empty; local accounts/analyses do not migrate automatically. Create a fresh account after deployment.

Official instructions: https://vercel.com/marketplace/tursocloud/database and https://docs.turso.tech/turso-cloud

## 2. Add two more production environment variables

In the **existing** Vercel project, open Settings / Environment Variables, add these entries for Production:

| Name | Value |
|---|---|
| APP_ORIGIN | https://truthlens-ai-js.vercel.app |
| JWT_SECRET | A unique randomly generated secret, at least 32 bytes |

Generate a strong secret in your VS Code PowerShell terminal (Node.js is already installed):

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Copy the generated 96-character value into the JWT_SECRET field. Do not reuse a password or publish the value. The two Turso variables and JWT_SECRET are server secrets. Never add values to code, GitHub, frontend VITE_ variables, screenshots, or chat. APP_ORIGIN is public and has no trailing slash or path. Mark the token and JWT_SECRET as sensitive where Vercel allows.

**Required variables:** TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, JWT_SECRET, APP_ORIGIN.

Official guide: https://vercel.com/docs/environment-variables/managing-environment-variables

## 3. Update your GitHub project without changing its URL

- Extract this updated ZIP into a separate temporary folder first.
- In Windows File Explorer, copy all extracted files and folders (including `.gitignore`, `.env.example`, and the new `api` folder) into the root of your existing local **TruthLens-AI-JS** repository. Accept the file replacement prompt. Keep your existing hidden `.git` directory and private local `.env`/SQLite database. The ZIP contains neither.
- Open that existing repository folder in VS Code. The folder should contain package.json, vercel.json, api, backend, frontend, ml-model and the hidden .git directory.
- Run these commands one at a time in PowerShell:

```powershell
git remote -v
git status
npm.cmd ci
npm.cmd run build:vercel
npm.cmd test
```

Verify origin is your existing repository, https://github.com/rahulraj-1311/TruthLens-AI-JS. If your folder isn't a Git repository, clone that repository to a new folder and copy the ZIP's files into the clone instead of running git init.

After tests pass, stage and inspect exactly what is being published:

```powershell
git add .
git status
git diff --cached --stat
```

Confirm no .env, token, database, node_modules or personal data are staged. If a secret was ever committed previously, remove it from tracking and rotate the exposed credential before continuing. Then:

```powershell
git commit -m "Fix Vercel backend and add persistent cloud database"
git push origin main
```

Do not force-push. If the push is rejected, fetch/pull and resolve the difference first. If GitHub prompts for authentication, sign in using the official Git credential manager.

## 4. Vercel deployment settings

On Vercel use the **same project and same GitHub repository**, not a new site. Check Settings / Build and Deployment if old values were overridden:

| Setting | Value |
|---|---|
| Framework Preset | Vite |
| Root Directory | Repository root (blank or .) |
| Install Command | npm ci |
| Build Command | npm run build:vercel |
| Output Directory | frontend/dist |
| Node.js | 24.x |

The included vercel.json defines these settings and routes:
- /api/* -> the api/handler.js Vercel function
- React navigation routes such as /register, /dashboard, /history/123 -> frontend index.html
- Static asset files remain served directly from the frontend build.

Build:vercel trains the supplied synthetic demo model, then builds the UI. The function can also train the tiny demo in memory if the generated model file was not bundled, without writing to read-only cloud storage.

After updating the environment variables and code, allow Git integration to deploy the latest main commit. If needed, open Deployments, select the latest deployment and Redeploy. Environment changes apply only to new deployments.

## 5. Test the live application

First open:

https://truthlens-ai-js.vercel.app/api/health

Expected JSON (not HTML or a 404):

```json
{
  "status": "ok",
  "db": {"status": "ready", "type": "turso"},
  "ml": {"status": "ready", "demo": true, "implementation": "JavaScript"},
  "deployment": {"mode": "hosted", "storage": "Turso Cloud", "extraction": false}
}
```

Then open the homepage and refresh. The model badge should indicate the demo model is online. Create a fresh test account with a unique password, analyze one sample, save it, check Dashboard & History, sign out and sign in again. Use an email you control and non-sensitive example text. Do not use someone else's email.

If desired, test that the account and analysis are preserved after a redeployment. The database should remain connected and the same JWT secret should remain configured.

If the /api/health endpoint is working, your resume live demo URL does not need changing.

## Local mode (still supported)

```powershell
npm.cmd ci
npm.cmd start
```

Open http://127.0.0.1:4173. Local mode uses your local database and no Turso credentials. `npm.cmd test` works without a cloud account. Admin in local mode: `npm.cmd run admin -- your-registered-email`.

## Optional cloud admin

This is not necessary for normal registration or the live demo. Only the owner of a database should do this. Stop the running local server if needed. Create a protected local .env file in the repository root with the exact TURSO_DATABASE_URL and TURSO_AUTH_TOKEN from the intended cloud database. The .env file is ignored by Git. Use an account you created and control; the app does NOT verify email ownership automatically. Do not grant roles based on an unverified email belonging to somebody else.

```powershell
npm.cmd run admin:cloud -- your-registered-email
```

Sign out and back in on the live site. No default admin or password is created. Remove the private .env file if no longer needed, or store it securely offline.

## Troubleshooting

| Problem | Check |
|---|---|
| /api/health returns Vercel 404 or HTML | Verify api/handler.js and vercel.json were committed at repo root; latest deployment is the updated commit; Framework Vite; root directory repo root. |
| /api/health returns 503 JSON | Verify the four environment variables are in Production, token is read/write and database exists. Redeploy. Check Runtime Logs without sharing secrets. |
| API returns 403 site not configured | APP_ORIGIN must match your actual production origin; no path, no trailing slash. Use your official HTTPS URL. |
| POST returns 403 cross-origin blocked | Access your site directly on the configured HTTPS origin, not embedded on a different website. |
| Model offline | Check /api/health and /api/model, check that build:vercel ran and no function runtime error occurred. |
| npm audit warning | Run npm audit. Do not force-upgrade packages blindly. |
| Vite chunk warning | A nonblocking bundle-size warning, not a failed build. |
| URL extraction disabled | Paste the accessible article text and optionally provide the source URL. Automatic website fetching is intentionally disabled on public hosting but works locally. |

Limitations: Hosted free tiers have quotas, so they are not an unlimited commercial service. This is a portfolio demo; the 48 synthetic examples do not establish real-world accuracy. Email verification, password recovery, self-service account deletion, full production security/privacy review and real-world generalization are not included. The cloud tests in this package simulate multiple instances using the actual libSQL SDK's local file transport. A live Vercel deployment and cloud Turso connection must be verified after you provision your own credentials.
