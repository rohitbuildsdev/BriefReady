# BriefReady — Round 2 proposal-aligned rebuild

**Clarify Before You Create.** This version preserves the uploaded BriefReady Studio design and uses the Round 1 proposal's evidence-linked workflow. It runs a React/TypeScript/Vite/Tailwind frontend and a deterministic Python/FastAPI/Pydantic backend. No external AI API or key is needed.

## Run locally on Windows

Requirements: Node.js 22+, npm and Python 3.11+. Extract the ZIP into a new folder and open it in VS Code. In the project root, open two terminals.

Terminal 1:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn api.app:app --host 127.0.0.1 --port 8000 --no-access-log
```

Terminal 2 (same project root):

```powershell
npm ci
npm run develop
```

Open the Vite URL printed in terminal 2 (usually http://localhost:5173). The development server proxies `/api` to port 8000. Keep both terminals running. Do not use the old static-only hosting instructions: this version needs the FastAPI backend. `npm ci` and `pip install` require dependency downloads.

## Workflow

1. Paste the original client request; the app preserves it verbatim.
2. Select Analyse request. The API constructs classifications and a draft in one request. Review Confirmed, Unclear and Missing tabs, with original wording visible alongside. Exact code-point source spans accompany source-linked items. Missing decisions contain no evidence quotation and remain questions.
3. Where appropriate, correct a source-linked classification. The application does not promote vague or conflicting words into confirmed scope automatically. Review scope risks and open decisions.
4. Select Review draft. The eight sections include a cautious summary, confirmed statements, unclear wording, missing decisions, qualitative risk flags, deliverables checklist, prioritized client questions and original request.
5. Edit any generated section; the original text remains read-only. Checklist and question rows may be removed or reordered. Questions have editable priority. Save section edits before copying. Copy the full brief or a single section, or download plain text. Saving to the browser archive is explicit; drafts are not persisted by default.

The application does not require a questionnaire, generate an execution prompt, estimate costs or contact clients. Rules are limited to English and common project phrasing, so all results need human review. User edits are identified as user-edited; they are not proof of client agreement.

## Production build (local verification)

Install frontend and Python dependencies as above, then run `npm run build`. Serve the built frontend and the API together:

```powershell
.\.venv\Scripts\python.exe -m uvicorn api.app:app --host 127.0.0.1 --port 8000 --no-access-log
```

Open http://127.0.0.1:8000. Deploy behind HTTPS if hosting publicly; restrict origin and avoid content logging. The original static-only deployment guidance is superseded. Hosting costs/availability are not guaranteed.

## Tests

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-test.txt
.\.venv\Scripts\python.exe -m pytest -q
npm test
npm run build
npx playwright install chromium
```

Start the production server on port 8000 and in PowerShell set `$env:BRIEFREADY_TEST_URL='http://127.0.0.1:8000'`, then `npm run test:e2e`.

See `docs/TEST_REPORT.md` for current verified results and limitations. Legacy Python extraction and questionnaire regression tests remain to protect the underlying engine, but the current UI only calls `/api/proposal`. The legacy API routes are retained for backward compatibility, not used by the current product workflow.

Privacy: request text is sent to the configured BriefReady backend. It is not sent to any external AI provider. The service has no database, and the interface does not automatically save drafts. Do not paste credentials or unauthorized confidential material. The source ZIP's `.env.local` is intentionally excluded.
