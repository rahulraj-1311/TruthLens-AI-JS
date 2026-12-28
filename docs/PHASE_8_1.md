# Phase 8.1 · Final local visual review

This historical review used in-memory SQLite on port 4174. Accounts and reports lasted for the lifetime of the test process. See [release verification](../PROJECT_STATUS.md) for subsequent hosted checks. The isolated Node 24 production build has entry `index-Cpx_I4zI.js`. Ten route documents and all 14 compiled assets matched the files on disk. CSS totals 21,646 bytes gzip, up 30 bytes for accessibility. The Windows WebKit fallback is unchanged.

## Changes and verification

- In `frontend/src/shell.css` and `frontend/src/workspace.css`, restored visible keyboard focus at the skip-link destination and after analysis. Chrome at 1440 px confirmed 2 px solid outlines in both Aurora themes after Tab and Enter and a successful local analysis. Pointer movement changed Aurora translation and the Analyze button highlight. The header retained 6 px glass blur.
- Chrome checked 12 views in Midnight at 1440 px and Pearl at 390 px with reduced motion. These covered sign-in, registration, the combined home and news editor, dashboard, history, saved report, profile, feedback, privacy and limitations, How It Works, Model Intelligence and the local admin workspace. No page overflow, JPEG requests, unexpected console errors or violations of the selected axe name, label and contrast rules were observed. The unresolved name check is the avatar initial. Its accessible name identifies the destination as Account settings.
- A separate sample compared computed foreground colors with background pixels under 835 visible text fragments with text fill temporarily hidden. The Pearl confidence percent sign measured 4.32:1. The final CSS adjustment blends the score text with the theme text color. Rechecking the affected saved report gave 5.43:1 Pearl and 5.14:1 Midnight for the percent sign. The lens and classification lighting are unchanged. These are single-point samples, with no guarantee for every animation frame. The final build reuses the other view results because the last change only targets the dial.
- The model checksum passed. Git comparison against `1461198` confirmed unchanged protected files including prediction logic, authentication, APIs, storage and production configuration. The local health check showed SQLite and a ready non-demo model.
- [Phase 8 results](PHASE_8.md) still apply to unchanged code. These include 32 regression checks, four browser environments, touch emulation, 320–1920 px layouts, chart and archive interactions, all eight animated scenes and five stages, pause, offscreen suspension, transitions and performance traces. Occasional 53–59 ms desktop long tasks and genuine high-confidence classification coverage remain open. No new cross-browser or performance benchmark is claimed. Local checks and data are in `qa-output/{final81,focus81,score81}.mjs` and `qa-output/phase81/chrome/`.

## Manual checks still required

- **Physical Android and iPhone** — Rotate, open the menu, enter an article with the keyboard shown, tap charts and history previews, then check pause and resume after backgrounding.
- **Safari on macOS and iOS** — Switch themes, inspect glass readability and the score dial, use Back and Forward between the journey and model pages, and repeat with Reduce Motion enabled.
- **VoiceOver or NVDA** — Follow the skip link, verify field labels and validation, listen for the result and confidence, navigate the chart table and verify dialog focus returns after Escape.

These checks require suitable hardware or assistive technology. The loopback URL is local to the computer running the preview. The release owner later accepted these outstanding limitations.
