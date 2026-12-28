# Motion Edition release verification

[Production website](https://truthlens-ai-js.vercel.app/) · [Released source](https://github.com/rahulraj-1311/TruthLens-AI-JS/commit/1e3984c7596a76e94140180355966dd5bc0e7454) · [Operations](DEPLOY_VERCEL.md)

**Released and verified on the public domain.** GitHub `main` and `motion-intelligence` both resolved to `1e3984c7596a76e94140180355966dd5bc0e7454` at the documentation review. Vercel reported one READY Git-sourced Production deployment for this revision. The protected Preview and Production builds used separate environments.

## What was tested

| Environment | Evidence | Scope |
| --- | --- | --- |
| Local SQLite and file-backed libSQL | 47 passing API, hosted-configuration and Preview guard checks in Phase 9C.1. Browser checks in Chrome, Edge, Firefox and Windows WebKit. | Session timeouts, expired database sessions, retry, draft retention and identity changes. Test fixtures cannot establish live connectivity. |
| Protected Preview | Synthetic registration, sign-in and sign-out, saved analysis, dashboard, history, feedback, cookie attributes and cross-account denial. Chrome verified the delayed session fix. Chrome, Edge, Firefox and Windows WebKit verified profile refresh and recovery from interrupted page loads. | Preview identity was verified before functional testing. The original full review and targeted retest used separate test runs. Browser cookie expiry and revoked sessions were exercised. The full eight-hour hosted lifetime was not waited out. |
| Production | Health reported ready Turso Cloud storage and a trained model. All 14 generated assets matched the reviewed build. Live model metrics matched the artifact. Chrome desktop at 1440 × 970 and Edge touch emulation at 390 × 844 exercised public navigation and visuals. | Public GET and HEAD requests only. Routine initialization and rate-limit accounting were permitted. No customer session, account creation, analysis submission or feedback submission was used for these checks. |

Public checks observed both Aurora themes, the five-stage journey, metric selection, draft retention, focusable navigation and protected-route redirects. Desktop checks recorded canvas updates for the sphere, lens, journey, shield, core, file stack and conversation scenes. The sign-in screens for protected destinations supplied the latter artwork. Authenticated dashboard and archive behavior was tested in Preview.

Anonymous History, Dashboard and Admin requests returned 401. An unknown API route returned a minimal 404. The model, environment and server-source paths tested returned 404. The HTML response included a content security policy and MIME sniffing protection. Production tests did not induce server faults.

## Two release blockers resolved

- A delayed session lookup previously allowed a returning member to submit as a guest. The editor now permits typing while waiting for identity and requires a confirmed save choice before submission. The protected retest produced exactly one saved report from one explicit submission.
- An interrupted lazy import previously left an empty application. The shell now shows recovery actions. Chrome and Edge recovered in place. Firefox and Windows WebKit retained the failed module and recovered in a new tab. Returning to the original editor preserved the unsaved draft.

## Performance evidence

During the [Phase 8 comparison](docs/PHASE_8.md), total JavaScript across gzip-compressed chunks fell 47.2% and the Dashboard chunk fell 96.3%. These are separate build comparisons, not page-load speed measurements. Phase 9C.1 measured 21,646 gzip bytes of CSS across the final assets. The release retained responsive, focus and animation rules despite exceeding the 21,000-byte target.

[Earlier motion measurements](docs/MOTION.md) and [accessibility sampling](docs/PHASE_8_1.md) describe specific builds. Simulated classifications were used to exercise rare visual states. They are excluded from the [model results](docs/MODEL_EVALUATION.md).

## Outstanding verification

- **Physical Android and iPhone** — test typing with the keyboard open, touch targets, orientation, long scrolling, backgrounding and resume.
- **Safari on macOS and iOS** — check glass contrast, transitions, Back and Forward, interrupted imports and reduced motion. Windows WebKit does not establish Safari behavior.
- **VoiceOver or NVDA** — check the skip link, input labels, validation, loading and recovery messages, confidence announcements, keyboard charts and dialog focus return. Automated checks do not establish accessibility conformance.
- **Database recovery** — a separate local SQLite export passed read-only integrity, foreign-key and expected-schema checks. The server snapshot time and an actual restore rehearsal remain unverified. No database was restored.
- **Generalization** — the documented evaluation used a stratified random holdout. Neither independent-source performance nor factual accuracy has been established.
