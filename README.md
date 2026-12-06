# BriefReady V2

**Clarify before you create.** A project-discovery workspace for freelancers, agencies and small teams. Paste a client request, resolve its open decisions, then edit and export a project brief and execution prompt.

## Run the downloaded project

Unzip the archive, open a terminal in the folder containing this README, and run:

```sh
npm start
```

Open **http://127.0.0.1:4173**. Node.js 22 or newer is required for this command. The archive includes the production build, so the command needs no package install, internet access, API key or billing account. If you have Python instead, `python -m http.server 4173 --bind 127.0.0.1 --directory dist` serves the same build. Use a localhost or HTTPS URL so browser workers, clipboard access and storage can function.

## First session

1. Paste a client message into **Project request**, or choose an editable example. **Analyse request** starts the on-device engine.
2. Work through the contextual questions. Every question has four choices and an expandable evidence excerpt. The last choice accepts custom details or leaves the decision open.
3. Use **Review now** at any point. Review original evidence alongside the decisions, follow any question back to its source, and record explicit client approval when applicable.
4. Choose **Generate brief**. The 14 sections include an editable overview, requirements, exclusions, deliverables, unresolved questions and an execution prompt.
5. Save individual edits, copy any section or the whole brief, or download the document as plain text. **Save brief** keeps a copy in the device archive.

## How the engine works

The same pure-Python engine runs inside a dedicated browser worker using a bundled Pyodide runtime, or through an optional FastAPI service. The default UI uses the worker. All font, image, runtime and application files are served from the same origin. The first analysis loads approximately 13 MiB of uncompressed runtime assets. Static hosting may compress or cache these files.

The engine identifies English-language clauses, technical terms, modality and concrete project constraints. Each source-derived finding carries a verified half-open Unicode code-point span `[start, end)`. A finding can cite several spans. Missing decisions have no quotation. The questionnaire can still explain the original context that prompted a missing decision.

Unresolved records carry a subject, source IDs, evidence, known scope, impact, constraints and candidate alternatives. Grammar frames compose their questions. A small vocabulary covers payment methods, booking confirmation, search coverage, notification channels and reports. Other rules cover deliverable scope, tentative features, visible design, ownership, timing, budget and sign-off. The project type labels the file and never selects a stored questionnaire.

The resolver preserves open answers, traces explicit custom statements that settle other questions, and prunes obsolete dependent answers. Shared asset ownership can introduce one named handoff follow-up. Client approval requires an explicit action. A source-dependent section that you edit is marked **User-edited**; its original evidence remains available separately.

## Limitations

BriefReady uses deterministic English-language rules. Unfamiliar vocabulary, subtle negotiations, references to previous conversations and complex conditional instructions can require manual interpretation. Its output is a discovery draft. Review the source and the open decisions before treating it as an agreement. Separate account billing, external integrations and automatic client messaging are outside the product.

The app retains a refreshable session in the current tab. Archiving is explicit and browser-profile-local. Private windows, browser cleanup and storage limits can remove local data. Download a copy to keep it independently. The browser build has no analytics, remote inference, application database or request-body transmission. A static host can see ordinary asset requests.

## Develop or rebuild

With Node.js 22+ and npm installed, run `npm ci` followed by `npm run develop` for the Vite development server, or `npm run build` for a production build. Dependency installation needs network access. The build copies the pinned Python runtime and engine into the static output. Deployment serves the `dist` directory.

| Path | Responsibility |
| --- | --- |
| `engine/core.py` | Evidence extraction, classification, unresolved decisions, question composition, resolution and document assembly |
| `api/app.py` | Optional FastAPI/Pydantic contracts and same-origin static hosting |
| `public/discovery-worker.js` | Loads the bundled runtime and executes the engine off the UI thread |
| `src/model.ts`, `src/engine.ts` | Reducer, validated response boundary, cancellation, copying and edited-document assembly |
| `src/main.tsx`, `src/style.css` | Request editor, questionnaire, review, document editor, examples, local archive and responsive UI |
| `tests/` | Python, API, frontend, accessibility and browser regression checks |

## Optional Python API

With Python 3.11+ and the included production build, install `python -m pip install -r requirements.txt`, then run `python -m uvicorn api.app:app --host 127.0.0.1 --port 8000 --no-access-log`. This serves the website and API together. The website keeps its on-device behaviour. API clients may explicitly POST to `/api/analyse` and `/api/brief`. Both accept the same object:

```json
{"text":"Build a booking website for students.","answers":{}}
```

The result includes the immutable request, findings, decision records, questions, active answers, decisions covered by another answer, and generated sections for the brief endpoint. To answer a question, send its ID with a `choice` taken from that question’s options, optional `custom` text, and optional `approved` boolean. The API validates its input, limits body size, uses same-origin defaults and stores no request. An API call transmits its text to the service chosen by the caller.

## Verify

- Engine and API: `python -m pip install -r requirements-test.txt`, then `python -m pytest -q`.
- UI and reducer: `npm ci`, then `npm test`.
- Browser and axe: `npm run build`, `npx playwright install chromium`, then `npm run test:e2e`. The runner starts the production server or reuses one on port 4173. Desktop and mobile projects run the actual browser Python runtime.
- Isolated CI can set `BRIEFREADY_TEST_STATIC=1` to fulfil same-origin file requests directly from the built directory. This exercises the same browser bundle and real WebAssembly engine. Intentional failure tests intercept individual assets or worker messages.

See [Engineering decisions](docs/DECISIONS.md), [test results](docs/TEST_REPORT.md), [public deployment instructions](docs/DEPLOYMENT.md) and [third-party notices](public/licenses/NOTICE.txt).
