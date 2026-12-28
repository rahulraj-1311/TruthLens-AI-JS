# TruthLens AI technical architecture

[Overview and diagram](../README.md#how-it-works) · [API](API.md) · [Model details](MODEL_EVALUATION.md) · [Operations](../DEPLOY_VERCEL.md)

## From an article to a report

1. [Workspace.jsx](../frontend/src/Workspace.jsx) accepts text or a link. Extraction is a separate request. The reader can edit the returned text before submitting. The live classifier sees only the text field. A report title and a source URL are metadata.
2. [main.jsx](../frontend/src/main.jsx) sends JSON to the same origin. Its API helper handles non-JSON responses, rate limits and session loss. The editor stays writable while [useSession.js](../frontend/src/useSession.js) resolves the account. A failed lookup leaves submission gated and offers retry.
3. [server.js](../backend/server.js) validates the request, authenticates the session if present and calls the in-process predictor. [classifier.js](../ml-model/classifier.js) builds a sparse vector, scores it and applies the uncertainty rules. No inference request goes to a third party.
4. Only an authenticated request with `save: true` inserts an analysis. The returned ID tells the client that the save succeeded. If a session expires between confirmation and submission, the API can still return an unsaved result. The editor warns about the missing ID and avoids resubmitting.
5. The report shows both scores, vocabulary coverage, a label and reasons. Reasons describe the decision rules. They do not identify factual errors in the article. External research links require a separate user action.

## Client architecture and recovery

[Shell.jsx](../frontend/src/Shell.jsx) owns the responsive navigation, shared motion settings and focus destination. React Router maps paths to components. The shell, editor and report logic load with the entry point. Account, Dashboard, Archive, How It Works, Model Intelligence and Support load on demand. The shared application context supplies session state, model metadata, service health and notifications.

| Failure or state change | Handling |
| --- | --- |
| First request is slow | Unknown identity is distinct from a confirmed guest. The UI waits for session confirmation before choosing save behavior. A 15-second timeout bounds the check. |
| Network or tab resumes | Online, visible-tab and persisted page events can recheck the session. An active check prevents duplicate lookups. Protected content hides while identity is pending. React Activity preserves same-account form state. |
| Identity changes | A change away from an authenticated account resets its editor state. Confirmed guests visiting protected pages go to sign-in. The account page validates the return destination. |
| Page import stalls or rejects | [lazyPage.jsx](../frontend/src/lazyPage.jsx) wraps shared import promises. The shell announces slow navigation after 650 ms. Failure or a 20-second deadline produces an alert, keyboard retry and a route back to the editor. |
| Browser retains a failed module | A failed retry offers an isolated, same-origin tab for the intended route. Keep the original tab open for the draft. No automatic reload or retry loop runs. |

The draft lives in the React tree for the life of the tab. It survives in-app navigation. Closing or hard-refreshing the tab discards it. Theme and motion preferences use local storage. Aborted data loads and URL checks prevent old report responses from replacing the active report.

## Server and storage

The local launcher builds static assets and starts Express on loopback. In Vercel, [the Node handler](../api/handler.js) creates the Express app on demand and can reuse it across requests in the same warm instance. [Routing](../backend/vercel-routing.js) restores the API path after rewrites. The bundled model contains the vocabulary, IDF array, Logistic Regression parameters and evaluation metadata. Training is a separate operation.

[The database adapter](../backend/db.js) presents a common query and batch interface. Local development uses `node:sqlite` with a file or `:memory:`. Hosted functions use the web libSQL client with Turso Cloud. A shared initialization promise avoids repeated setup in one warm instance. The Preview identity checks run before database initialization. See the [deployment guide](../DEPLOY_VERCEL.md) for exact scope.

| Table | Access and lifetime |
| --- | --- |
| `users` | Contains the profile, password hash, role and active status. Registration creates a normal user. Admin actions recheck the role on the server. |
| `sessions` | Associates a random session ID with an account and expiry. Logout removes the current session. Password changes invalidate existing sessions and issue a replacement. |
| `analyses` | Stores article text, optional source, owner, result and report details. Reads and deletes bind both record and user ID. Deletion removes feedback references in the same batch. |
| `feedback` | An optional report reference must belong to the sender. A conditional insert checks ownership at write time. Deleting an analysis preserves the message. |
| `rate_limits` | Hosted instances share counters keyed by an HMAC of the limiter, client address and time window. Expired counters are cleaned in bounded batches. The local limiter uses process memory. |

### Authentication and request controls

- Registration and password changes use bcryptjs with cost 12. Password validation requires at least 10 characters and at most 72 UTF-8 bytes.
- The server signs an eight-hour HS256 JWT with a subject and unique session ID. Verification checks signature, issuer, audience, expiry, the matching database session and active user. The cookie is HttpOnly, SameSite Strict, path `/` and Secure in hosted mode. Client navigation guards complement server-side checks.
- Express checks the request host, validates the Origin header when supplied and rejects cross-site mutations. Mutating requests require JSON. The parser limits bodies to 128 KiB. Queries bind user input as parameters. API responses disable caching.
- The general budget is 180 API requests per minute. Registration, login and password changes share 12 requests per ten minutes. Analysis and extraction have additional limits of 30 and 8 per minute respectively.
- [Extraction](../backend/extract.js) restricts URLs to public HTTPS, validates DNS answers, selects a public IPv4 address and uses it for the connection. The downloader rejects redirects and unsupported formats, limits responses to 1 MiB and enforces deadlines. Hosted extraction adds authentication and an exact hostname allowlist. Pasting permitted text is the fallback.

## Rendering motion with Canvas 2D

[The sphere](../frontend/src/sphere.js) distributes points using a golden-angle spiral with deterministic variation. The full and small geometries use 1,200 and 350 nodes respectively. Testing only selected Fibonacci index offsets for short links bounds the neighbor search. The display can start with the same geometry whether animation is running or paused.

[Sculpture.jsx](../frontend/src/Sculpture.jsx) loads the shared renderer on visibility and disposes each scene when its canvas or kind changes. [sculptures.js](../frontend/src/sculptures.js) builds the lens, core, documents, bubbles, shield, identity and learning scenes. For projected shapes it rotates points around X, Y and Z, then projects depth onto a two-dimensional canvas. With a virtual camera at 600 units the scale is

```text
scale = 600 × radius / (600 − depth)
```

The renderer reuses projected points, orders surfaces by depth and layers translucent fills, gradients and highlights. It samples the latest pointer position once per painted frame. The easing fraction `1 − exp(−6 × dt)` moves the rotation toward its target using elapsed seconds, with frame deltas capped at 50 ms.

Full and lightweight sculpture modes target up to 60 and 30 draws per second respectively. They cap pixel density at 1.5 and 1. Sustained slow frames can reduce quality or stop continuous drawing. These are scheduling targets. Actual rates depend on the device.

### Motion, accessibility and performance

- [useMotionActive.js](../frontend/src/useMotionActive.js) combines intersection, document visibility and motion preferences. The pause control affects ambient effects. Cleanup removes observers, listeners and pending frames. Some lightweight scenes draw a still frame.
- The shell uses native page transitions where supported and a CSS fallback on Windows WebKit. A skip link, visible focus, keyboard navigation, live status messages and text alongside result colors keep information available beyond animation.
- [Dashboard.jsx](../frontend/src/Dashboard.jsx) uses SVG, keyboard controls, tooltips and tabular details. Recharts remains in the package manifest. [Archive.jsx](../frontend/src/Archive.jsx) paginates summaries ten at a time, caches opened text in memory and scans up to five uncached reports per action. Transform and clip animations reduce repeated layout work.
- In the [paired Phase 8 measurements](PHASE_8.md#production-build-size), total gzip JavaScript across all output chunks fell from 264,846 to 139,949 bytes. In the same audit, 20 chart switches produced one long task, down from 20. These development measurements describe those builds and test conditions. They do not measure current production load time.

For the scope of browser testing and unresolved manual checks, see [release verification](../PROJECT_STATUS.md).
