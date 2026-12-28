# Phase 5.1 visual review

The changes are local and uncommitted on `motion-intelligence`. The production build is served on [Analysis](http://127.0.0.1:4174/), [Dashboard](http://127.0.0.1:4174/dashboard) and [How it works](http://127.0.0.1:4174/about). Port 4173 was already occupied. Port 4174 uses its own in-memory SQLite database. Register a temporary account there to see the protected dashboard. Its contents disappear when the preview process exits.

## Visual inventory

Open the [local screenshot gallery](../qa-output/phase51/index.html) to compare the three pages. The gallery and test evidence live in the ignored `qa-output/phase51/` directory.

| Viewport | Aurora theme | Input and motion |
| --- | --- | --- |
| 1440 × 1000 | Midnight and Pearl | Keyboard and mouse |
| 820 × 1024 | Midnight | Emulated touch |
| 390 × 844 | Midnight and Pearl | Emulated touch |
| 320 × 740 | Pearl | Emulated touch with reduced motion |

Each of the six combinations has matching `before/` and `after/` images for `dashboard`, `analysis` and `guide` (18 pairs). The filename starts with the theme and width, for example `dark-1440-dashboard.png`. The analysis captures show the report panel. The dashboard captures use 12 real saved predictions in isolated test accounts. All 12 were Uncertain, with a mean confidence of 53.4%.

The `interactions/` folder contains 44 images. Each combination includes stages 1–5, the scored sample and the analysis result. Desktop Midnight also includes the request in flight and the error state. Separate `perf-*` captures cover chart and archive profiling.

## What changed

- **Intelligence Core.** The dashboard header holds a translucent icosahedron with lit triangular faces, a segmented metal band, independently moving orbit paths, particles, small floating shapes and a shadow. Pointer position influences orientation. The core becomes a still on constrained devices. All counts and charts retain their original data sources.
- **Truth Detection Lens.** A document seen through concentric rings occupies the ready state. Only an outstanding analysis starts the scanning effect. An error freezes the neutral lens. A returned classification lights the existing numeric dial, with the label, explanations and links in HTML. The homepage sphere is unchanged.
- **How it works.** A glass newsprint composition replaces the visible cover photograph. A sticky desktop figure follows the five sections during native scrolling. Touch layouts place compact illustrations directly in the sections. The visual transitions rotate and rescale the geometry while light trails move through the scene.

The renderer rotates 3D vertices, applies perspective division, sorts the crystal faces by depth and separates the near and far portions of projected orbits. It shades triangles using their normals. Gradients, clipping, layered textures and highlights simulate glass, magnification, reflections and caustics. The optics are illustrative. The renderer uses Canvas 2D and CSS perspective without ray tracing or new dependencies.

## Functional checks

| Stage | Verified behavior |
| --- | --- |
| 1. News input | Selecting a sample changes the presented text and clears prior results. Scrolling and stage navigation make zero analysis requests. |
| 2. Preprocessing | Lowercasing and alphanumeric matching mirror the classifier. Community update starts with the token `a` and has 31 alphabetic tokens. |
| 3. TF-IDF | The first adjacent pair is `a city`. Switching to single tokens and choosing `the` shows four occurrences and a log frequency of 2.386. The lesson distinguishes this from fitted IDF and normalization. The feature shapes are illustrative. |
| 4. Classification | Logistic Regression is the live model. Naive Bayes is labeled evaluation only. The lesson covers all three uncertainty rules. Confidence and coverage matched the response. |
| 5. Analysis report | The report starts explicitly unscored. Both scores, the label and reasons matched the response after a manual run. The verification guide remains available. |

Headless Chrome exercised all five numbered targets, focus transfer, Back, Next, scroll selection, sample selection and execution on all six layouts. The sample requests used `save: false`, returned null IDs and left the test history empty. Community update returned 53.7% and Short claim returned 51%, both Uncertain. No horizontal page overflow appeared at the tested sizes.

The browser harness held a real analysis request before forwarding it to inspect the pending state. It also aborted a request to check the stationary error lens, then cleared the draft. The extraction check held a separate extraction request and used the backend's existing rejection of a loopback URL. The lens stayed ready during extraction. The application adds no delay or progress estimates.

The existing label mapping selects positive emerald, negative rose or uncertain amber. The amber state matched a real API response. No real emerald or rose outcome was available. A read-only check of the local CSV article bodies with the approved predictor, limited to trimmed lengths of 20–15,000 characters, also yielded only Uncertain. The maximum observed confidence was 66% in Fake.csv and 64.2% in True.csv. This was a UI coverage check. The files overlap the model development data and cannot serve as an independent accuracy evaluation. No predictions were fabricated.

Blocking the optional renderer chunk in Chrome still allowed an unsaved guide prediction and a workspace confidence readout. The final preview returned the built entry page, and all six gallery selections loaded their images successfully.

## Build and regression

- Vite production build passed. The shared entry went from 99.01 to **99.06 kB gzip**, below the 100 kB limit. The lazy renderer is 5.40 kB, How It Works is 5.76 kB and the existing sphere remains 2.58 kB by Vite's estimate. The separate Dashboard chunk including Recharts is 131.99 kB.
- Summing individually gzipped stylesheets with Node gives **24,368 bytes** against the approved 24.28 kB baseline. This is about 0.09 kB higher and remains above the earlier 21 kB aspiration. Compression estimates vary slightly by tool.
- The 31 non-training integration, extraction, hosted and Preview checks passed. The non-training CSV parsing test passed separately. The two training tests were excluded. The original API and hosted suites use files, so ignored test copies used in-memory fixtures. The API test applied the admin update in-process. The hosted test shared a local in-memory libSQL client across the two app instances. The separate admin CLI process and cross-connection persistence were outside these checks.
- `node scripts/verify-model.js` verified the approved SHA-256 digest `5a002c7a734c4a954551a56f0e920a90831023e0ca489922beb59d431758f919`. Backend routes, security controls, authentication, database configuration, model files, original photos and package manifests are unchanged.

## Performance and limits

The final Chrome sample measured animation callbacks that painted a new canvas in roughly 1.2-second windows after settling. It excludes compositor and GPU completion time. Desktop used 1440 × 1050, mobile emulation 390 × 844. These short samples do not establish performance on physical devices.

| Scene | Desktop FPS | Desktop p95 / maximum ms | Touch FPS | Touch p95 / maximum ms |
| --- | ---: | ---: | ---: | ---: |
| Core | 60 | 1.2 / 1.5 | Still | — |
| Ready lens | 60 | 1.4 / 3.3 | 30 | 0.7 / 0.9 |
| Token stage | 60 | 1.7 / 6.7 | 30 | 0.8 / 2.0 |
| Classifier stage | 60 | 1.2 / 1.5 | 30 | 1.4 / 2.1 |

No long tasks or layout shifts appeared during these final steady-state scene samples. No decorative draw callbacks were observed in the paused, offscreen, reduced-motion or simulated hidden-document windows. The renderer caps pixel ratio at 1.5 or 1, reuses mesh buffers and a cached paper texture, and reduces quality after sustained slow frames. Continuous slow frames at reduced quality stop animation. This adaptive trip point was reviewed in code. The constrained core and reduced-motion stills were observed directly.

| Interaction | Recorded Phase 5 baseline | Phase 5.1 final sample |
| --- | --- | --- |
| Chart type change | 167 ms desktop, 150 ms mobile | 64 ms desktop, 57 ms mobile |
| Dashboard refresh | 55–64 ms tasks | No long task in final sample. An earlier run had 79 ms on desktop. |
| Chart hover | Up to 51 ms | No long task in final sample |
| Archive preview | 49 FPS desktop | 59 FPS desktop with 59–62 ms tasks, 90 FPS emulated mobile |

Archive FPS measures page frame callbacks during preview toggles. The decorative frame cap applies to the sculptures. Run-to-run variation and different workloads limit causal comparisons. Phase 8 should profile chart remounts, refresh and archive preview layout and paint on physical devices, recheck CSS cost, and investigate label coverage with independently sourced examples before any model decision.

## File inventory

New application files are `frontend/src/Sculpture.jsx` and `frontend/src/sculptures.js`. Integration edits are in `frontend/src/useMotionActive.js`, `Dashboard.jsx`, `dashboard.css`, `Workspace.jsx`, `workspace.css`, `HowItWorks.jsx` and `how-it-works.css` in that same directory. This report is `docs/PHASE_5_1.md`. Prior uncommitted work remains in place.

Ignored local helpers under `qa-output/` include `check51.mjs`, `functional51.mjs`, `final51.mjs`, `fit51.mjs`, `articles51.mjs`, `regression51.mjs`, the in-memory test copies, `build-perf51.mjs`, `perf51.mjs` and `serve51.mjs`. Raw evidence includes [build output](../qa-output/phase51/build.txt), [regression output](../qa-output/phase51/regression.txt), [interaction checks](../qa-output/phase51/interactions.json) and [performance samples](../qa-output/phase51/perf.jsonl).
