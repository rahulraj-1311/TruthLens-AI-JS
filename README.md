# TruthLens AI

[GitHub repository](https://github.com/rahulraj-1311/TruthLens-AI-JS) · [Live demo](https://truthlens-ai-js.vercel.app/) · [API](docs/API.md) · [Deployment](DEPLOY_VERCEL.md)

**Think before you trust.** TruthLens classifies English news text using a JavaScript machine learning pipeline. Use the result to guide independent research. Language patterns cannot establish whether a claim is true.

This README describes the Midnight Intelligence working tree. The public URL points to the existing deployment. Deployment of these changes has not been verified.

## What you can do

- Analyze a headline or article as a guest. Paste 20–15,000 characters, or extract accessible text from a supported public HTTPS page. Review the text before submitting.
- Inspect the classification, confidence, vocabulary coverage and reasons. Open external sources for further research. The Google research link sends an excerpt of up to 150 characters when opened.
- Sign in to save analyses, explore activity and classification charts, search and filter recent reports, export JSON, delete individual records and submit feedback with an optional saved report reference.
- Review the model comparison, confusion matrices, interactive workflow and privacy guide. Change your name and password or sign out in account settings.
- Administrators can review feedback and manage the active status of ordinary accounts. No default administrator password is provided.

## Midnight Intelligence

The responsive React shell uses an investigative lens mark, editorial serif headings, system sans-serif type and tabular numerals. Obsidian, forest, silver sage, champagne and porcelain tokens live in `frontend/src/tokens.css`. Shared components in `ui.jsx` and `Shell.jsx` support a collapsible sidebar, mobile navigation, service status, keyboard focus, light and dark themes and reduced motion. Reports pair semantic colours with text. Recharts loads on analytics routes. Fonts and imagery require no third-party requests.

## Technology

| Layer | Implementation |
| --- | --- |
| Browser | React, Vite, React Router, Lucide, Recharts, CSS |
| API | Node.js 24.x, Express, JSON REST, bcryptjs, signed JWT cookies with server sessions |
| Storage | Local Node SQLite or hosted Turso Cloud via the libSQL JavaScript client |
| Hosting | Vercel static frontend and Node function in `api/handler.js` |
| ML | Native JavaScript, TF-IDF, Logistic Regression, Multinomial Naive Bayes |

No Python environment, separate inference server or paid AI API is required.

## Windows setup

Install Node.js 24.x with npm and Git. Open PowerShell in VS Code. If you already have the repository, start at its root and skip the clone commands.

```powershell
git clone https://github.com/rahulraj-1311/TruthLens-AI-JS.git
Set-Location TruthLens-AI-JS
node --version
npm.cmd ci
node scripts/verify-model.js
```

Stop if verification fails. Restore the approved tracked artifact before starting. The local launcher creates a synthetic demonstration artifact if the model is missing. After successful verification run:

```powershell
npm.cmd start
```

Open [the local workspace](http://127.0.0.1:4173). The start script builds the UI and starts Express on loopback. SQLite data stays under `backend/data/` by default. Local mode needs no Turso credentials. Without a configured local `JWT_SECRET`, restarting the server invalidates existing cookies. Use a private ignored `.env` for local settings. Change the port with `$env:PORT="4180"` before starting if necessary. Stop with Ctrl+C.

To grant local admin access, register an account you control and run `npm.cmd run admin -- your-registered-email` against the intended local database. Sign out and back in. Email ownership is not verified automatically.

## Model architecture and recorded evaluation

The project identifies its corpus as the ISOT Fake and Real News Dataset. The artifact records a user-supplied Fake/True import. The metadata alone cannot authenticate the dataset version. After normalized duplicate and conflicting-label removal, 39,099 records remained, including 17,904 misleading and 21,195 reliable examples. The deterministic stratified random split allocated 29,324 to training and 9,775 to held-out evaluation.

The trainer fits word unigram and bigram features, sublinear term frequency, inverse document frequency and L2 normalization on training data. Class-balanced, regularized Logistic Regression drives live predictions. Multinomial Naive Bayes is evaluated for comparison.

| Recorded held-out model | Accuracy | Macro precision | Macro recall | Macro F1 |
| --- | ---: | ---: | ---: | ---: |
| Logistic Regression | 95.09% | 95.14% | 94.97% | 95.05% |
| Multinomial Naive Bayes | 95.96% | 95.97% | 95.89% | 95.93% |

These are aggregate metrics from the approved artifact, available from `GET /api/model`. The two-class evaluation uses a different decision rule from live prediction. A random holdout can share publishers, topics and dates with training. These scores cannot guarantee performance on new reporting.

Live confidence is the higher class score. Fewer than eight alphabetic tokens, vocabulary coverage below 35% or a leading score below 70% produces **Uncertain** before rounding. All three bundled examples can legitimately return Uncertain. Check original evidence, dates and independent sources. See [model evaluation notes](docs/MODEL_EVALUATION.md).

### Optional ISOT training for separate experiments

Training overwrites `ml-model/artifacts/model.json`. Use a separate disposable checkout with dependencies installed and an authorized copy of the dataset. Keep the release checkout and its approved model untouched. Put `Fake.csv` and `True.csv` under `ml-model/data/isot/`. Both need a `text` column. An optional `title` is prepended. Fake maps to misleading and True to reliable. The importer accepts up to 200 MB per file and 60,000 rows combined.

```powershell
npm.cmd run train -- --dataset-dir "ml-model/data/isot"
```

Restart the experimental server to load its new artifact. Running the trainer with no dataset arguments writes a synthetic demonstration model. Neither training command belongs in a release build. A different artifact requires separate evaluation and approval before changing the release checksum.

## Release checks and deployment

```powershell
npm.cmd run build:vercel
node --test tests/api.test.js tests/hosted.test.js tests/extract.test.js
git diff --check
git status --short --untracked-files=all
```

These checks avoid retraining. The larger `npm.cmd test` suite includes synthetic training tests. No dedicated lint or type-check script is defined.

Use the repository root in Vercel, Node.js 24.x, `npm ci`, `npm run build:vercel` and output directory `frontend/dist`. Configure server-only `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET` and the exact HTTPS `APP_ORIGIN`. Use separate preview data and credentials. Follow the [release checklist](DEPLOY_VERCEL.md) for the model bundle, optional extraction hosts and post-deployment checks.

## Operational limits

- History returns the latest 500 personal summaries. Title and URL searches run locally. Full text requires one authorized request per uncached report, in optional cancellable groups of up to five. Large scans can encounter rate limits. Dashboard metrics based on limited records indicate their scope.
- Hosted extraction is disabled by default. Enabling it requires approved exact hostnames and signed-in users. Redirects, private addresses, paywalls, script-rendered pages and access restrictions can prevent extraction. Paste text you are allowed to use instead.
- Administrators can see account information and feedback. Deleting a saved analysis removes its feedback reference while retaining the message. Avoid sensitive inputs. Email verification, password recovery and self-service account deletion are unavailable.
- Hosted plans have resource limits. Hosted-mode tests use local libSQL file transport and cannot establish live cloud connectivity. See [release status](PROJECT_STATUS.md).
