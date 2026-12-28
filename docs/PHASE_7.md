# Phase 7 · Authentication, account and support

[Motion notes](MOTION.md) · [Released version](../PROJECT_STATUS.md)

This report describes the Phase 7 build. The original screenshot comparison remains in the local QA archive.

## What changed

| Source under frontend/src | Phase 7 changes |
| --- | --- |
| Account.jsx | Uses the shield on registration, direct sign-in and the profile and admin sign-in paths. Groups account details, name, password and session in separate cards. Adds an orbit around the monogram and shows the existing busy indicator on logout. |
| account.css | Styles the glass panels, focus rings, invalid fields, password toggles, form states and responsive account layout. |
| Support.jsx | Adds the privacy shield and uses the shared reveal observer for the five chapters. The Feedback component remains unchanged. |
| support.css | Styles the privacy header, chapter cards, heading scroll clearance and small screens. |
| sculptures.js | Adds the projected shield, keyhole, bevels, glints and identity orbits to the existing lazy renderer. Both scenes share its clock, view and theme state, pointer handling and cleanup. |

The sign-in paths from Dashboard, History and Feedback retain their approved artwork. The files `camera.jpg` and `reading-room.jpg` remain on disk. No new packages, API calls, authentication options or application timers were added. Success, error and loading states still follow the application’s requests and responses. Profile initials and controls remain HTML. The art is decorative.

## Verification

- The Vite production build passed. The running local server uses an explicitly injected in-memory SQLite database. Ten routes returned the current entry document and all 19 generated assets matched the build byte for byte. The server reported SQLite ready and a ready, non-demo model. Preview accounts disappear when the server stops.
- The unmodified API, hosted-mode, extraction and preview suites passed 31 tests. The CSV parser test also passed. The suites used temporary local SQLite and file-backed libSQL fixtures. The hosted fixture reported deferred Windows temporary file cleanup. The two synthetic training tests were excluded. No production service was used.
- Chrome captured registration, sign-in, account and privacy before and after at 1440 and 390 px in Midnight and Pearl, plus 320 px in Pearl with reduced motion. Checks covered viewport overflow, actual card and field widths, artwork and all disclosure paragraphs. Additional 768 and 1024 px checks passed. The gallery contains 20 pairs.
- Keyboard walkthroughs at 1440 px Midnight and 390 px Pearl with reduced motion used real loopback responses. Empty submissions focused the first invalid field. An overlong UTF-8 password was rejected locally. Tab and Space toggled password visibility. A test-only gate held a real registration request to check disabled controls and the absence of a premature success message.
- Both runs received 201 on registration, 200 on display-name update, 401 with the wrong current password, 200 on password change, 200 on logout, 409 on duplicate registration, 401 on sign-in with the old password and 200 with the new password. The tests checked the HTTP-only cookie, its removal on logout, cleared password fields, the protected return route and persisted display name. All five chapter buttons transferred focus. There were no uncaught page errors.
- The signed-in Feedback page retained its form and conversation scene. The signed-out destination checks found the core, archive, conversation and shield in the expected places.
- The approved ISOT model SHA-256 matched `5a002c7a734c4a954551a56f0e920a90831023e0ca489922beb59d431758f919`. No changes to backend, authentication logic, data schema, training, prediction or thresholds.

## Local measurements

The shared entry measured 99.13 kB gzip. The lazy renderer measured 8.18 kB, Account 3.78 kB and Support 4.69 kB. Combined compressed CSS across all chunks was 25,440 bytes, above the proposed 21 kB budget.

Local animation samples in `qa-output/phase7/performance.json` record browser animation callbacks and actual canvas draws separately. The following rates use canvas draws over two seconds after the route settled. A separate Midnight run timed the callback drawing the artwork with the cursor over it. Callback time excludes later GPU compositing.

| Desktop route and sample theme | Draws per second | Median callback | 95th percentile | Maximum |
| --- | ---: | ---: | ---: | ---: |
| Login · Midnight | 59.3 | 0.80 ms | 1.20 ms | 1.70 ms |
| Registration · Pearl | 59.9 | 0.70 ms | 1.10 ms | 1.20 ms |
| Account · Midnight | 59.9 | 0.50 ms | 0.90 ms | 1.20 ms |
| Privacy · Pearl | 59.2 | 0.90 ms | 1.30 ms | 1.80 ms |

Chrome reported no long tasks in the sampled two-second windows. All four scenes stopped drawing on pause and resumed on play. The profile and privacy scenes stopped offscreen and resumed on return. Reduced-motion sign-in and the 390 px profile and privacy scenes produced zero additional draws after their initial render. Small, coarse-pointer and low-power configurations use still artwork for the new scenes.

## Limitations

The 390 px Privacy load produced about 0.115 cumulative layout shift in the sample. A follow-up trace at that width attributed a 0.121 shift to the shared footer and header actions during initial loading. The shared shell is unchanged. Results are short local headless Chrome observations. Mobile and tablet sizes are emulated. Physical-device, other-engine and assistive-technology testing remain open.

## Local evidence

The new report is `docs/PHASE_7.md`. Local verification scripts in the ignored `qa-output/` directory are `views7.mjs`, `auth7.mjs`, `perf7.mjs`, `review7.mjs`, `pointer7.mjs` and `cost7.mjs`. Their gallery, screenshots, baseline disclosure text and measurements are under `qa-output/phase7/`. The generated site is in `frontend/dist/`. These local files are separate from the website.
