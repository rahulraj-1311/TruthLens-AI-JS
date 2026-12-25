# TruthLens AI — JavaScript Edition (v2.0.0)

Converted the earlier Python/Flask model to native JavaScript and retained the React/Vite UI, Node/Express backend, local SQLite database, auth, history, dashboard, admin and feedback. No Python runtime required.

Model: TF-IDF + Logistic Regression; Multinomial Naive Bayes comparison. Real data may be supplied as text/label CSV or Fake.csv and True.csv. Bundled synthetic demo data is for testing only.

Environment: Node 24+, npm, optional PORT and TRUTHLENS_DB. Startup creates a JWT secret; no second ML server or API key. Model stored as JSON.

Run: npm.cmd ci, npm.cmd start. A Windows batch launcher is included. See README.md and docs/API.md.

Testing: JavaScript model unit tests and end-to-end local API integration tests. Browser UI reused from tested earlier edition; see verification details below. Real-data generalization and successful external news site extraction remain unverified. Public production deployment remains outside the scope of this educational prototype.

Verified in Linux with Node 24: npm ci, frontend production build, all 11 Node tests (including API subtests), first-start automatic JavaScript training, Chromium user workflow (analysis, theme, registration, history, charts, model results, mobile navigation). Windows launcher and commands were not executed on Windows.
