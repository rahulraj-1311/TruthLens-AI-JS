# TruthLens AI — Midnight Intelligence: Motion Edition

**Explore how a news classifier reads a story, where its confidence comes from and when it should abstain.**

[Open the live app](https://truthlens-ai-js.vercel.app/) · [Try the five-stage walkthrough](https://truthlens-ai-js.vercel.app/about) · [Compare the models](https://truthlens-ai-js.vercel.app/model) · [Release verification](PROJECT_STATUS.md)

![Midnight Aurora showing the interactive network sphere, article editor and glass analysis lens](docs/images/desktop-midnight.png)

## What problem does it solve?

A reader who sees a confident label on a headline still needs to know what the model measured. TruthLens analyzes the language of English news text and shows the two class scores, vocabulary coverage and reasons for uncertainty. It also points readers toward primary evidence and independent reporting. **The classifier cannot establish whether a claim is true.**

Try the *Community update* example in [How it works](https://truthlens-ai-js.vercel.app/about). The recorded example has 100% vocabulary coverage and a leading score of 53.7%. The report says **Uncertain**. Knowing every word still leaves the model with little evidence to favor either class.

## Explore the application

| Area | What you can do |
| --- | --- |
| [News analysis](https://truthlens-ai-js.vercel.app/) | Paste 20–15,000 characters as a guest. Signed-in users can also extract text from supported public HTTPS sites on the hosted app. Review the text before analyzing it. |
| Analysis report | Compare the class scores and coverage, read the reasons, export JSON and follow research links. |
| Dashboard and archive | Sign in to save reports, inspect activity and confidence distributions, search summaries, filter by date or label, preview articles and delete your own reports. |
| [Model insights](https://truthlens-ai-js.vercel.app/model) | Compare performance on the same evaluation set, explore confusion matrices and step through the classification pipeline. |
| Account and feedback | Update a display name or password, sign out and submit feedback with an optional reference to a saved report. Administrators can review feedback and manage user status. |

## The visual experience

Midnight Aurora and Pearl Aurora share a Liquid Glass interface. Move the pointer over the homepage sphere or a primary button, switch themes, then follow an article through input, preprocessing, TF-IDF, classification and reporting. The artwork uses projected 3D geometry drawn on Canvas 2D. The dashboard has an orbiting Intelligence Core, the editor a Truth Detection Lens and the archive a stack of glass documents. Speech bubbles accompany feedback and a shield accompanies account and privacy screens.

![Pearl Aurora showing layered news documents and the first stage of the interactive walkthrough](docs/images/desktop-pearl.png)

[Midnight mobile view](docs/images/mobile-midnight.png) · [Pearl mobile view](docs/images/mobile-pearl.png) — captured with browser touch emulation. The motion control pauses ambient animation. Reduced-motion preferences and offscreen suspension limit continuous drawing.

## How it works

```mermaid
flowchart TD
    Browser["Browser · React and React Router"] -->|HTML, JS and CSS| Web["Vite production build"]
    Browser -->|Same-origin JSON| API["Express API · Node.js"]
    API -->|Submitted text| ML["TF-IDF and Logistic Regression"]
    Model["Verified model.json"] --> ML
    ML -->|Scores and uncertainty rules| API
    API -->|Sessions and authorized records| Store{"Runtime"}
    Store -->|Local| Local["SQLite"]
    Store -->|Hosted| Cloud["Turso Cloud via libSQL"]
    API -->|Optional extraction| Fetch["Restricted public HTTPS fetch"]
```

| Layer | Implementation |
| --- | --- |
| Client | React 19, React Router 7, Vite 8, Lucide, CSS, SVG charts and Canvas 2D |
| Server | Node.js 24.x, Express 5, REST, Helmet, bcryptjs and signed JWT cookies |
| Machine learning | Native JavaScript, sparse TF-IDF, Logistic Regression and Multinomial Naive Bayes |
| Storage | Node SQLite locally, Turso Cloud via the libSQL client when hosted |
| Deployment | Vercel static assets, SPA rewrites and a Node function at [api/handler.js](api/handler.js) |

Vercel serves the frontend and routes `/api/*` to Express. Local development uses one loopback Express server for both. The classifier runs in the Node process using a tracked artifact. It needs no external inference service.

## What the model measured

The project identifies its corpus as the **ISOT Fake and Real News Dataset**. The artifact records a user-supplied Fake/True import and cannot independently authenticate its version. Cleaning left **39,099** examples. A deterministic, stratified random split assigned **29,324** to training and **9,775** to evaluation.

The vectorizer learns unigrams, adjacent word pairs and inverse document frequencies from training data alone. Both classifiers use the same normalized TF-IDF features. **Logistic Regression serves live requests.** Multinomial Naive Bayes is the evaluation comparison.

| Held-out binary classification | Accuracy | Macro precision | Macro recall | Macro F1 |
| --- | ---: | ---: | ---: | ---: |
| Logistic Regression | 95.09% | 95.14% | 94.97% | 95.05% |
| Multinomial Naive Bayes | 95.96% | 95.97% | 95.89% | 95.93% |

These scores use a binary cutoff of 0.5. The live report returns **Uncertain** for fewer than eight alphabetic tokens, coverage below 35% or a leading score below 70%. Otherwise it displays **Likely Reliable** or **Potentially Misleading**. Decisions precede display rounding. The random split can share publishers, dates and topics across sets. No live three-outcome accuracy or independent publisher benchmark is claimed.

[Evaluation methodology and matrices](docs/MODEL_EVALUATION.md) · [Live aggregate metrics](https://truthlens-ai-js.vercel.app/api/model)

## Run locally

Install Git, Node.js **24.x** and npm. From a terminal, clone the repository and verify the supplied model.

```sh
git clone https://github.com/rahulraj-1311/TruthLens-AI-JS.git
cd TruthLens-AI-JS
npm ci
node scripts/verify-model.js
```

If verification fails, stop and recover the approved artifact. The local launcher can generate a synthetic demo when the file is missing. Once verification succeeds, run `npm start` and open [127.0.0.1:4173](http://127.0.0.1:4173/). Use `npm.cmd` in Windows PowerShell if script policy blocks `npm`.

- Start builds the frontend before serving it. Restart after source changes. Stop with Ctrl+C.
- SQLite defaults to `backend/data/truthlens.sqlite`. No cloud credentials are needed. An optional ignored `.env` can set `PORT`, `TRUTHLENS_DB` and a local-only `JWT_SECRET`. Without a stable local secret, restarting invalidates cookies.
- For a disposable local session in PowerShell, set `$env:TRUTHLENS_DB=':memory:'` before starting. Data disappears when the process stops.

### Build and run the non-training checks

```sh
npm run build:vercel
node --test tests/api.test.js tests/extract.test.js tests/hosted.test.js tests/preview.test.js
```

The build verifies the approved SHA-256 before running Vite. The complete `npm test` suite also exercises synthetic training. Keep experimental training in a separate checkout. See the [model notes](docs/MODEL_EVALUATION.md) for the import format.

## Security and operating limits

- Passwords are hashed with bcrypt. An eight-hour, HttpOnly, SameSite Strict cookie is Secure on hosted deployments. Each authenticated request also requires an active user and an unexpired server session. Ownership checks scope reports and feedback links to the signed-in account.
- The API checks allowed hosts and request origins, validates JSON, limits traffic and restricts article downloads. Redirects, paywalls and script-rendered pages can prevent extraction. Paste permitted text if needed.
- Guest analyses are unsaved. A signed-in user can opt out of saving. Avoid sensitive content. Opening the Google research link shares an excerpt of up to 150 characters with that service. Administrators can see account information and feedback.
- History lists the latest 500 reports. Full-text scans fetch uncached reports in small batches. Email verification, password recovery and self-service account deletion are unavailable.
- The model is public in this repository. The deployed app excludes model and configuration files from public routes. Preview uses separate credentials and a branch-specific database identity check.
- Production verification used public pages and guest access checks. Authenticated workflows were exercised in protected Preview. Physical devices, real Safari, screen readers and a database restore rehearsal remain unverified.

## Documentation

[Technical architecture](docs/ARCHITECTURE.md) · [API reference](docs/API.md) · [Model evaluation](docs/MODEL_EVALUATION.md) · [Motion design](docs/MOTION.md) · [Performance measurements](docs/PHASE_8.md) · [Deployment and recovery](DEPLOY_VERCEL.md) · [Release status](PROJECT_STATUS.md)
