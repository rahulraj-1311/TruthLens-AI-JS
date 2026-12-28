# Phase 8 · Performance, stability and quality assurance

**Ready for local visual review. Hold production sign-off.** The preview at [localhost:4174](http://localhost:4174/) uses the current production build and an isolated in-memory SQLite database. Accounts and reports disappear when this process ends. The [local evidence gallery](../qa-output/phase8/index.html) includes both Aurora themes, before and after captures, and clearly marked UI fixtures.

Work stayed on `motion-intelligence`. The comparison uses the uncommitted Phase 7 source and build saved before optimization. Phase 8 retained the Aurora artwork, Liquid Glass surfaces, keyboard and motion controls, the five-stage journey, account flows and disclosures. No production connection, deployment or model training was performed.

## 8A · What changed

- The Dashboard now draws the activity area and confidence bars with responsive SVG. Profiling implicated chart mounting during switches. Keeping a heavier chart mounted in an intermediate trial still left long tasks. The shipped page avoids loading Recharts, keeps the ring, entrance animations, pointer and touch details, keyboard controls and data table, and keeps the selected view on refresh. A pointer event during keyboard scrolling no longer clears the keyboard tooltip.
- Archive previews reveal the excerpt with clipping and opacity. Adjacent rows move using transforms instead of interpolating the list layout on every frame. Rows and filtering reuse unchanged work. Pending focus frames and movement animations have cleanup.
- CSS coverage and source review identified obsolete rules and unused variables. Six lazy stylesheets now share one compressed file. State-specific, responsive and accessibility rules were retained even when a short coverage run did not match them. The header uses less backdrop blur. Static glass highlights and shadows remain.
- The sculpture renderer handles pending pointer positions at paint time and skips unnecessary geometry and gradient work. Superseded page data reads are aborted on cleanup. No runtime dependencies were added. The dependency manifest still lists Recharts.

### Production build size

Bytes, summed per output file with the same Node zlib gzip method on both builds. Rows for individual chunks are subsets. The last row includes HTML, SVG and retained photographs. These totals describe the build directory. An individual page fetches only a subset.

| Output | Raw before | Raw after | Gzip before | Gzip after |
| --- | ---: | ---: | ---: | ---: |
| All JavaScript | 869,826 | 412,040 | 264,846 | 139,949 |
| Entry JavaScript | 308,812 | 308,992 | 98,140 | 98,201 |
| Dashboard JavaScript | 471,904 | 12,676 | 130,219 | 4,793 |
| Lazy sculpture JavaScript | 17,649 | 17,699 | 8,116 | 8,145 |
| All CSS | 93,177 | 93,614 | 25,440 | 21,616 |
| Initial CSS | 41,509 | 41,408 | 10,465 | 10,397 |
| Four preserved JPEGs | 649,013 | 649,013 | 648,469 | 648,469 |
| All output | 1,613,072 | 1,155,723 | 939,400 | 810,678 |

Compressed JavaScript fell 47.2% overall and 96.3% for Dashboard. Vite transformed 2,274 modules, down from 2,878. Its separate entry estimate was 99.21 kB versus 99.13 kB, within the proposed 100 kB limit. The entry grew slightly.

CSS gzip fell 15.0%, leaving **616 bytes above the 21 kB target**. Raw CSS grew by 437 bytes. The main saving comes from compressing related rules together. The first secondary route downloads 11,219 bytes of shared styles in place of an individual 1,810–2,801 byte file. Subsequent secondary routes reuse the file. The analyzer still loads independently.

### Interaction measurements

The [paired measurements](../qa-output/phase8/comparison.json) use local headless Chrome 159, 12 real saved reports, Midnight at 1440 × 1050 and emulated touch Pearl at 390 × 844. Each build and width used ten alternating chart switches, one refresh, five first preview open/close cycles and five cached cycles. Values show before → after in milliseconds. Task time is median accumulated browser main-thread work across the entire observation window, including ongoing motion, automation and a 490 ms settling period. It cannot measure click-to-response latency. The long-task column counts tasks at least 50 ms.

| Width and action | Task time | Long tasks | p95 frame interval | p95 canvas callback |
| --- | ---: | ---: | ---: | ---: |
| 1440 switch | 264.5 → 174.5 | 10 → 1 | 22.2 → 11.5 | 2.3 → 1.9 |
| 390 switch | 182 → 124.5 | 10 → 0 | 11.4 → 11.3 | 2.1 → 2.0 |
| 1440 refresh | 287 → 257 | 1 → 1 | 33.4 → 22.3 | 2.0 → 2.5 |
| 390 refresh | 188 → 175 | 0 → 0 | 22.2 → 11.5 | 1.6 → 1.8 |
| 1440 first preview | 712 → 529 | 0 → 1 | 44.4 → 22.4 | 1.1 → 1.0 |
| 390 first preview | 500 → 317 | 0 → 0 | 22.2 → 11.5 | 1.0 → 1.2 |
| 1440 cached preview | 678 → 395 | 0 → 0 | 33.3 → 22.0 | 1.1 → 1.0 |
| 390 cached preview | 462 → 219 | 0 → 0 | 22.2 → 11.4 | 0.9 → 0.9 |

The longest chart-switch task dropped from 136 to 59 ms. Desktop refresh and one first preview each recorded a 53 ms task. The paired baseline had no preview long task, although earlier Phase 5.1 samples saw 59–62 ms. Desktop first-preview median style recalculation fell from 334 to 164 ms and cached from 325 to 135 ms. Mobile equivalents fell from 228 to 102 ms and 216 to 68 ms.

Frame intervals use distinct animation-frame timestamps, excluding duplicate same-tick callbacks at sample boundaries. Median desktop first-preview callback cadence rose from 55.6 to 75.1 Hz. Canvas callback measurements exclude GPU work. Peak callback time in the final samples was 2.9 ms. The worst desktop refresh interval reached 100 ms, up from 77.7 ms in the single baseline refresh. These short traces cannot establish sustained display FPS, field performance or a universal absence of stalls.

## 8B · Layout, motion and navigation

| Privacy cold load | Median shift before | Median shift after |
| --- | ---: | ---: |
| Midnight 1440 | 0.05915 | 0.00022 |
| Pearl 390 | 0.12097 | 0.00000 |

Five fresh browser contexts per width and build produced the same result within each group. Sums exclude shifts after recent user input. The Phase 7 trace pointed to the footer and session actions moving during startup. Reserving header space and keeping the footer out of the pending page removed the measured mobile jump. A small desktop shift remains.

- Delaying the requested Dashboard JavaScript by 850 ms kept the existing analyzer visible. Dashboard and History received main-content focus after navigation. Chrome retained arrival and departure animations. The delay simulated a slow chunk on loopback.
- Windows WebKit exposed native view transitions but its renderer crashed during navigation. It now uses the CSS entrance fallback and skips theme snapshots. Engines lacking snapshot support use the fallback as well. Supported Chromium browsers retain native transitions. History and saved reports share a route key so returning preserves filters.
- Chrome completed 60 How It Works ↔ Model Intelligence round trips including rapid changes and Back/Forward under both themes, desktop, touch emulation and reduced motion. Tracked walkthrough observers returned to zero, relevant listeners returned to baseline and no detached walkthrough canvas drew. No related page or console errors recurred.
- The sphere, lens, core, archive, journey cover, conversation, identity and shield drew during pointer movement and stopped for pause, reduced motion and simulated document hiding. All five stage scenes animated. Scrolling confirmed suspension for all eight scenes. Four short pages used extra test-only bottom space to scroll their canvases fully out of view and verify resumption.
- A first heap trace retained pages through DevTools handles created by the test. A second pass used DOM predicates and repeated garbage collection over five seven-page cycles. After warm-up, listeners stayed at 248, DOM nodes ranged from 942 to 970 and ended at 951, and JS heap went from 4,899,996 to 4,721,888 bytes. Detached nodes ended at zero. This is a bounded leak check.

## 8C · Prediction investigation

**The repeated Uncertain labels were expected for these inputs.** The predictor at `1461198`, the current direct predictor, the local analysis API, the analyzer and saved reports agreed on all 15 [documented inputs](../qa-output/phase8/predictions.json). Checks covered label, confidence, both scores, reasons, vocabulary coverage and dial position. The original 12 also matched the earlier investigation and averaged 53.4% confidence. History and Dashboard counts agreed. All three built-in journey examples returned the corresponding real results without saving additional reports.

The leading class scores ranged from 51.0% to 59.9%. All were below the live 70% threshold before rounding. Short claim also had only six alphabetic tokens. The constructed vocabulary check had zero coverage. Reservoir notice scored 53.3% with 85.7% coverage and Independent appeal scored 52.1% with full coverage. The binary evaluation uses a 0.5 cutoff. The live predictor also checks input length and vocabulary coverage. See [model evaluation](MODEL_EVALUATION.md). These examples do not estimate general accuracy. No held-out labels were consulted.

**Separate UI fixtures.** Real runs verified amber and zero counts for both other categories. Browser-only intercepted responses exercised emerald, rose and amber, a 1/2/1 distribution (25/50/25%) and five bins with counts 0, 1, 0, 1, 2. Tests covered labels, pointer or touch, keyboard navigation, dismissal, the data table, refresh and nonblank lens rendering in Midnight 1440 and 320 and Pearl 1440 and 390. All 24 fixture captures are marked simulated. No fixture was persisted as a prediction. Genuine high-confidence results and a genuine mixed account remain unobserved.

## 8D · Functional and security regression

The isolated Windows Node.js 24.24.0 runtime passed the production Vite build and **32 non-training test-runner checks**. The API, extractor, hosted and Preview suites contributed 31 and the CSV parser contributed one. The two classifier cases that invoke training were excluded. Tests used temporary local SQLite or file-backed libSQL fixtures. Hosted behavior was exercised locally. There was no Turso connection.

| Scope | Observed result |
| --- | --- |
| Sessions and accounts | Passed registration, protected redirect, login, profile update, wrong current password, password change, invalid old credentials, duplicate account, logout and session checks. |
| Analysis and reports | Passed text submission, actual score display, chart counts, report details, independent accounts and no saved result on failed submission. |
| URL extraction | Passed controlled article extraction with synthetic HTML and stubbed DNS/HTTPS transport. Checked pinned address, private destination, redirect, invalid content type and oversized content handling. No live publishers contacted. |
| Dashboard and History | Passed delayed loading, forced request failure, retry, empty states, pagination, sort, category/date filters, invalid range, text search, preview and return to preserved filters. |
| Deletion | Passed cancel with Escape, restored focus, failure without data loss, pending controls, successful list and detail deletion, and pagination updates. |
| Feedback | Four successful local submissions with storage checks. Also covered linked reports, pending state, failed requests and recovery. |
| Authorization and safeguards | Passed account isolation, admin and disabled-account behavior, secure hosted sessions across local instances, host/origin rejection, hosted extraction restrictions, rewrite routing and Preview database guard tests. |
| Rate limits | Observed rejection at the configured limits for extraction, analysis and general requests. Existing hosted tests checked the shared login counter. |

### Integrity

`node scripts/verify-model.js` matched the approved SHA-256 for `ml-model/artifacts/model.json`.

```text
5a002c7a734c4a954551a56f0e920a90831023e0ca489922beb59d431758f919
```

All 27 tracked files under the protected path set matched revision `1461198` by Git comparison. No extra untracked files appeared in those paths. The set covers `api`, `backend`, `ml-model`, `frontend/public`, `frontend/vite.config.js`, both package files, `scripts`, `tests` and `vercel.json`. Authentication, cookies, storage, thresholds, prediction logic, original photographs and production configuration remain unchanged.

## 8E · Browsers and accessibility

The matrix covers Login, Registration, Analyze, Dashboard, History, saved report, Account, Feedback, Privacy, How It Works, Model Intelligence and Admin in Midnight and Pearl. A local fixture provided admin access. Each combination was checked for page overflow, control bounds and visible JPEG elements. Across 288 view checks no layout failures or unexpected page errors remained. Widths are CSS pixels on Windows.

| Browser | Widths | Layout checks | Critical workflows |
| --- | --- | ---: | ---: |
| Chrome 159.0.8154.113 | 1920, 1440, 1024, 768, 390, 320 | 144/144 | 2/2 |
| Edge 159.0.4402.78 | 1440, 390 | 48/48 | 2/2 |
| Playwright Firefox 142.0.1 | 1440, 390 | 48/48 | 2/2 |
| Playwright WebKit 26.0 | 1440, 390 | 48/48 | 2/2 |

The final build passed eight end-to-end browser workflows. Each engine exercised 1440 Midnight with ordinary motion and 390 Pearl with emulated touch and reduced motion. The workflow followed a protected redirect through registration, real saved analysis, keyboard chart details, theme change, preview, saved report, feedback, profile, logout and another protected redirect. Final WebKit checks supersede earlier crashes. Existing layout results were reused for unaffected engines.

- Chrome ran 24 axe-core 4.14.1 scans across the 12 views at 1440 Midnight and 390 Pearl. No violations were reported for the selected WCAG A/AA rules after correcting visible names for navigation, account and journey controls. Some contrast and visible-label comparisons remained inconclusive.
- Keyboard checks covered main-content focus, the walkthrough stages, tooltips, accessible chart data, deletion dialog dismissal, form controls and visible focus. Tabbing from Feedback yielded a 2 px solid focus outline in both themes. The eight tested foreground tokens against five opaque background tokens had minimum contrast ratios of 6.03:1 Midnight and 5.52:1 Pearl. Button text against the accent token measured 13.79:1 and 7.90:1. These checks cannot resolve every composited glass or animated background.
- Mobile sizes were emulated. Windows WebKit 26.0 is a test engine. A separate WebKit 27.2 runtime could not launch locally. Real Safari, physical phones and assistive technology sessions were outside the available environment. Automated scans and keyboard checks cannot establish screen-reader usability or full conformance.

## 8F · Build, inventory and decision

The final build produced `frontend/dist` with entry `index-BlLuEt4M.js`. Ten local route responses matched the built HTML and all 14 files in `dist/assets` matched byte for byte. The health endpoint reported local SQLite and the trained model in non-demo mode.

### Files changed during Phase 8

The following inventory compares the saved Phase 7 working tree to the current source. Earlier uncommitted changes remain in place.

| Location | Files |
| --- | --- |
| `frontend/src` routing and screens | `Account.jsx`, `Archive.jsx`, `Dashboard.jsx`, `HowItWorks.jsx`, `ModelIntelligence.jsx`, `Shell.jsx`, `Support.jsx`, `main.jsx` |
| `frontend/src` styles | `archive.css`, `dashboard.css`, `navigation.css`, `pages.css` (new), `polish.css`, `shell.css`, `tokens.css` |
| `frontend/src` motion | `sculptures.js` |
| `docs` | `PHASE_8.md` (new), `MOTION.md`, `MODEL_EVALUATION.md` |

Local QA scripts and isolated tools are in ignored `qa-output/`. Measurements, browser records, local inputs, the baseline source snapshot and the gallery are in `qa-output/phase8/`. Relevant scripts include `bench8.mjs`, `summarize8.mjs`, `matrix8.mjs`, `critical8.mjs`, `lazy8.mjs`, `motion8.mjs`, `finish8.mjs`, `heap8.mjs`, `ml8.mjs`, `fixtures8.mjs`, `flows8.mjs`, `extract8.mjs` and `feedback8.mjs`. The existing `navigation6.mjs` and `auth7.mjs` checks were reused. For WebKit, consult `fixed.json` and `flows.json` for final results. The generated build and test evidence are separate from application source.

### Remaining review

1. Review the local build visually, especially the SVG charts, archive transitions and glass readability. On real iOS Safari and Android hardware check touch, orientation, reduced motion, scrolling and sustained frame timing.
2. With VoiceOver or NVDA check navigation announcements, focus order, validation messages, chart alternatives and dialogs. Manually inspect text over glass and controls flagged as inconclusive by axe.
3. Treat the CSS overage, initial secondary-page stylesheet cost and occasional desktop long tasks as remaining performance risks. Recheck with representative hardware and network conditions before release.
4. If naturally occurring confident results become available, verify the mixed chart and illumination with genuine data. Keep model thresholds and evaluation data unchanged.
5. A future authorized hosted review must verify database isolation separately. The existing Preview guard recognizes `midnight-intelligence` or missing branch metadata and does not cover the named `motion-intelligence` branch. Production data, real external publishers and live deployment behavior were not tested here.

Stop at Phase 8 for visual approval. No commit, push, merge or deployment was made.
