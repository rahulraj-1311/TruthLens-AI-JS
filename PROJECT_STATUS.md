# Midnight Intelligence release candidate

Local quality audit completed. Pending approval for an isolated preview. The redesigned release has not been verified on Vercel or against live Turso Cloud. Follow [the release checklist](DEPLOY_VERCEL.md).

## Verification scope

- The Windows audit machine ran Node.js 26.15.1 with existing dependencies. Repeat a clean install and build on the project’s declared Node.js 24.x before promotion.
- `npm.cmd run build:vercel` passed, including the approved SHA-256 check. Vite reported no large-chunk warning. The main JavaScript bundle was 300.88 kB and the largest shared chart chunk was 418.48 kB. The latter is loaded on analytics routes. All five public assets matched the output byte for byte. The static output contained no raw CSV, SQLite, model or environment files.
- `node --test tests/api.test.js tests/hosted.test.js tests/extract.test.js` passed all 17 checks reported by Node. This matches the preceding milestone. The historical full suite included three additional classifier tests. That file was excluded because it invokes training. No held-out data was opened.
- The hosted test used two instances and the SDK’s local file transport. Windows reported deferred temporary database cleanup after client close and retries. A lock or access error persisted long enough to exhaust the retries. The exact owner was not established.
- Headless Chrome and Edge each completed 110 layout combinations across the 11 requested screens at 320, 390, 768, 1024 and 1440 pixels. Dark mode used normal motion and light mode requested reduced motion. Automated checks included page overflow, headings, labels, image loads and chart width. Screenshots were spot-checked separately. Both browsers share Chromium. Firefox, Safari, real touch devices and screen reader testing remain open.
- Temporary accounts and databases covered authentication, account changes, administrator denial and feedback review, analysis, dashboard states, mobile navigation, archive filters, report reload and deletion. The three existing sample scores and labels matched API responses. See [evaluation notes](docs/MODEL_EVALUATION.md). Extraction verification covered the HTML fixture, invalid input and hosted restrictions. No live publisher fetch was verified.

## Operational decisions

The API returns at most 500 recent history summaries. Search needs one request per previously unloaded full article. The archive now reuses opened report text in memory, fetches up to five texts per explicit scan and cancels pending work when stopped, filtered or unmounted. Server pagination and indexed full-text search would require separate API work.

The project has no lint or type-check scripts. Vite compilation and runtime checks do not substitute for these. No additional packages were installed. Keep the existing server-side extraction restrictions, authentication, rate limits and model thresholds intact.

A build checksum check cannot prove function packaging. Require non-demo status and the expected evaluation metadata from the deployed preview before considering production promotion.
