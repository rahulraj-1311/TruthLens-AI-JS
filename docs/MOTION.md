# Midnight Intelligence motion

For the released Motion Edition, see [the rendering architecture](ARCHITECTURE.md#rendering-motion-with-canvas-2d) and [production verification](../PROJECT_STATUS.md). The sections below preserve development measurements for their original builds.

## Phase 8 verification

The [Phase 8 report](PHASE_8.md) records the Phase 8 performance, accessibility, browser and model checks. Earlier measurements below are historical. The Dashboard now uses SVG with keyboard details and a data table. Archive previews animate clips and neighboring row transforms. Keep the analyzer stylesheet independent of the shared lazy page styles.

The final paired Chrome samples recorded 21,616 bytes of gzip CSS and 139,949 bytes of gzip JavaScript across all chunks. Chart switching produced one long task in 20 switches, down from 20. Desktop refresh and first preview each produced one 53 ms task. Mobile Privacy shift fell from 0.12097 to zero in five loads. Desktop shift fell to 0.00022.

The Windows WebKit port uses the CSS route entrance because native page snapshots crashed during navigation. The slow-chunk check preserved the visible analyzer. The rapid navigation suite found no stale walkthrough draws or remaining walkthrough observers. The eight sampled scenes suspended offscreen, on pause, on simulated document hiding and with reduced motion. Workflows passed in Chrome, Edge, Firefox and Windows WebKit. Chrome and Edge share the Chromium engine. Physical Safari, phone hardware, assistive technology and confident real predictions remain open.

## Phase 1 audit

React Router keeps Shell mounted. The workspace ships in the entry bundle. Account, Archive, Dashboard, How It Works and Model Intelligence load on demand. Keep shared rules in motion.css and page-specific keyframes in their route styles. Recharts animation remains disabled. The workspace already respects reduced motion when scrolling to results.

The sidebar currently animates width and content margin. Profile layout work before extending it in Phase 3. The workspace score arc and gauge repaint while changing. Keep them bounded to their current small surfaces. Archive focus restoration and lesson focus use frame callbacks for navigation and must work with motion disabled.

## Usage

Use --fast for color feedback, --duration for controls, --reveal for entrances and --scene for illustration or score changes. Use --ease for entrances and --spring for small controls. Cap staggered starts at 200 ms. Coarse pointers and small screens shorten durations. Reduced motion removes animations and transitions while preserving meaningful state transforms such as the selected tab.

Mount useMotionActive(ref) on a stable element for repeating effects. Stop rendering frames when false and cancel pending callbacks on cleanup. Keep text, focus and final data visible independently of animation. Use a static fallback when observation is unavailable.

## Proposed performance budgets

- Keep shared entry JavaScript below 100 kB gzip and all route CSS combined below 21 kB gzip. Baseline was 96.65 kB and 18,986 bytes respectively. Measure the production build after each phase.
- Target 60 fps on desktop with at most 4 ms of scripting per animation frame. Cap decorative work at 30 fps on constrained devices and fall back to a still if sustained frame time exceeds 33 ms. No decorative frame loops in hidden tabs, offscreen or with reduced motion.
- Avoid motion-induced layout shifts and main-thread tasks of 50 ms or longer. Prefer transform and opacity. Profile real interactions before release.
- Keep optional graphics out of the initial bundle. Review compatibility, license, compressed size and runtime traces before adding any dependency.

## Phase 8 follow-up from the dashboard and archive

- Repeat the Phase 5 dashboard profiles on desktop and physical touch devices. In the final local Chrome sample, changing chart type recorded 167 ms on desktop and 150 ms on emulated mobile. Refresh recorded 55-64 ms tasks, hover reached 51 ms, and the desktop archive preview averaged 49 fps. Profile Recharts mounting, layout and paint separately. Check that hover and refresh preserve the selected metric without replaying chart entrances. Recheck the combined CSS budget, which reached 23,362 bytes gzip in Phase 5.
- Verify a multi-category classification ring using genuine saved results in an isolated account. Check counts and percentages against the dashboard response, including zero-count categories, sector hover, keyboard access, both themes and narrow viewports. The 12 Phase 5 examples all returned Uncertain, so only a single visible sector was observed.

## Phase 8 checklist from Phase 5.1 approval

The [Phase 5.1 review](PHASE_5_1.md) records the measurement conditions and previous results. The first four investigations are complete. The last three have partial coverage from fixtures and browser emulation, detailed in [Phase 8](PHASE_8.md).

- [x] Revisit combined CSS size. Phase 5.1 measured 24,368 bytes (24.37 kB gzip). Phase 5.2 measured 24,717 bytes (24.72 kB gzip) against the proposed 21 kB budget.
- [x] Profile dashboard chart switching. The final sample still recorded 64 ms on desktop and 57 ms on emulated mobile.
- [x] Investigate archive preview performance. Desktop averaged 59 FPS with 59–62 ms long tasks during preview toggles.
- [x] Investigate repeated Uncertain classifications with independent examples. Record which rules trigger and distinguish live decisions from binary holdout scores.
- [ ] Verify emerald and rose illumination against genuine Likely Reliable and Potentially Misleading API responses. Only amber has been observed.
- [ ] Verify the multi-category dashboard chart against genuine saved results, including sector totals, percentages and keyboard interaction.
- [ ] Test on physical mobile devices and across browsers, including Safari and Firefox. Check both Aurora themes, touch controls, scrolling and reduced motion.

## Phase 6 uncertainty check

Replaying those 12 texts through the local API with saving disabled returned confidence from 51% to 59.9%. Every result triggered the below-70% rule. Coverage ranged from 86.7% to 100%, above the 35% minimum. Only Short claim also triggered the length rule with six alphabetic tokens. The three documented sample results matched MODEL_EVALUATION.md. These application checks cannot estimate how often a wider population of articles will be classified as Uncertain.

## Phase 6 navigation correction

Returning from the five-stage walkthrough to Model Intelligence could trigger scroll and resize measurements after React detached the section refs. The walkthrough now disconnects its observer and listeners during layout cleanup and checks that each section is connected. The renderer owns its cleanup from creation, cancels its animation frame and releases pointer listeners on exit. Pointer tracking drops stale route targets. Frame deltas stay nonnegative when a restart and the first frame share a refresh cycle.

The final production build passed. The local Chrome check in `qa-output/navigation6.mjs` exercised Midnight and Pearl at 1440 px and emulated touch at 390 px, plus reduced motion at 320 px Midnight and 1440 px Pearl. Each configuration ran three round trips, one Back/Forward pair and six rapid round trips between `/model` and `/about`. All 60 round trips completed without page or console errors. After transitions settled, tracked walkthrough observers returned to zero and tracked scroll, resize and pointer listeners returned to baseline. No detached walkthrough canvas drew a frame. Reduced-motion checks confirmed still artwork. These checks cover the observed lifecycle, not a full heap audit.

The final non-training regression run passed 32 checks with isolated in-memory API and hosted fixtures. An earlier run also executed two synthetic classifier tests despite the exclusion filter. Both passed. The approved model checksum matched after both runs. Physical device and cross-browser testing remain open for Phase 8.

## Phase 5.2 artwork verification

Both protected routes previously displayed the shared sign-in image `/camera.jpg` for guests. The sign-in panel now uses the validated destination to select the core or the digital archive. The corresponding signed-in headers use the same two scenes. The original photos remain in place. The mobile core now uses the simplified animation budget of up to 30 FPS. Both scenes honor pause, reduced motion and offscreen suspension.

Chrome verified changing frames, paused stills, offscreen suspension and resumption, 320 px reduced motion, dashboard chart switching and archive previews. The local gallery in `qa-output/phase52/index.html` contains 16 before/after pairs and two canvas recordings. The production build passed with a 99.13 kB gzip entry and 6.20 kB lazy renderer. Both localhost servers matched the build. All 32 non-training regression checks and the model checksum passed.

## Release boundary

The repository Preview database guard explicitly recognizes midnight-intelligence and missing Preview branch metadata. A named motion-intelligence branch does not receive that guard. Verify isolation independently before any authorized Preview.
