# AI Interview Platform: Phase 1 (foundation and core application)

> **DEVELOPMENT BUILD. Speech, voice and AI services are simulated (fake).**
> Working title only (brand name is OPEN, OQ-10). Nothing here is an approved brand, vendor or value.

## What this build is, and is not

**Is:** the foundation and first working user flows. A Next.js static-export frontend and a FastAPI backend
that together run a real set-up journey against a real API:

Landing → guest start → **Set-up wizard** (Profile → Consent → Audio check → Interview set-up → Review)
→ **"Set-up confirmed"** → "Delete my data".

- The consent step comes before the audio check. The microphone is never opened before consent is accepted,
  and only on an explicit click.
- The audio check is local only: a live level meter, a generated test tone and a device selector. No audio is
  sent, stored or logged.
- "Delete my data" removes the session and then verifies it is gone.

**Is not:** there is no live interview, no voice, no JD processing, no company data, no scoring and no report.
There is no sign-in. Those are Phase 2 and Phase 3 (and some are blocked on owner decisions or providers).
The UI says so. All speech-to-text, text-to-speech and LLM behaviour is a clearly labelled **fake adapter**
that is only exercised by its unit tests and the provider factory.

## Prerequisites

| Tool | Version used while building | Note |
|---|---|---|
| Python | 3.13 (3.11+ required) | |
| Node.js / npm | 22 / 10 (Node 20 LTS+ should work, UNVERIFIED) | |
| Chromium | only for Playwright e2e | see Troubleshooting |

No Docker, no local database, no Redis, no local models. Do not install anything globally.

## First-time setup

**bash (macOS / Linux / WSL)**

```bash
# 1) backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
cd ..

# 2) environment (names only in .env.example; the local placeholder secret is used when APP_ENV=local)
cp .env.example .env

# 3) frontend
cd frontend
npm install
echo "NEXT_PUBLIC_API_BASE_URL=http://localhost:8000" > .env.local
cd ..
```

**PowerShell (Windows)**

```powershell
# 1) backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
cd ..

# 2) environment
Copy-Item .env.example .env

# 3) frontend
cd frontend
npm install
"NEXT_PUBLIC_API_BASE_URL=http://localhost:8000" | Out-File -Encoding ascii .env.local
cd ..
```

## Run (two processes only)

**bash**

```bash
# terminal 1: backend (http://localhost:8000)
cd backend && source .venv/bin/activate
uvicorn app.main:create_app --factory --port 8000

# terminal 2: frontend (http://localhost:3000)
cd frontend && npm run dev
```

**PowerShell**

```powershell
# terminal 1
cd backend; .\.venv\Scripts\Activate.ps1
uvicorn app.main:create_app --factory --port 8000

# terminal 2
cd frontend; npm run dev
```

Open <http://localhost:3000>. Health check: <http://localhost:8000/api/v1/health>.
The same commands are available as VS Code tasks (`Terminal → Run Task…`, see `.vscode/tasks.json`).
The app factory form (`--factory`) is used so that a missing required variable fails with a clear message
instead of an import error.

## Test

| What | bash | PowerShell |
|---|---|---|
| Backend tests | `cd backend && source .venv/bin/activate && pytest` | `cd backend; .\.venv\Scripts\Activate.ps1; pytest` |
| Backend lint and types | `ruff check . && mypy app` | same |
| Offline migration SQL | `alembic upgrade head --sql` | same |
| Frontend lint, types | `cd frontend && npm run lint && npm run typecheck` | same |
| Frontend unit tests | `npm test` | same |
| Static export build | `npm run build` (writes `frontend/out/`) | same |
| Bundle secret scan | run `npm run build`, then `npm test` (the scan test reads `out/`; it is SKIPPED if `out/` is absent) | same |
| End to end | `cd frontend && npx playwright test --workers=1 --trace off` | same |
| Secret scan | `python scripts/scan_secrets.py` (and `--self-test`) | `python scripts\scan_secrets.py` |

The e2e run builds the static export pointing at a backend on port 8100, starts that backend (fake adapters,
memory store) and a tiny static file server on port 3100, then drives Chromium. It uses ports 8100 and 3100,
so it does not collide with the dev servers. Screenshots are written to `docs/phase1/evidence/`.

PostgreSQL contract tests run only when `DATABASE_URL` is set. Otherwise they are reported **SKIPPED**
(a SKIPPED check is not a pass).

## Troubleshooting

1. **`Missing required environment variable APP_ENV`**: copy `.env.example` to `.env` (repository root or `backend/`).
2. **`no adapter for provider 'x' exists in this build`**: only `fake` exists in Phase 1 for `STT_PROVIDER`, `TTS_PROVIDER` and `LLM_PROVIDER`.
3. **Browser shows "We couldn't reach the server"**: start the backend; make sure `NEXT_PUBLIC_API_BASE_URL` matches its port and that `ALLOWED_ORIGINS` contains the frontend origin (CORS allows only listed origins). Restart `npm run dev` after editing `.env.local`.
4. **"Session has ended or was deleted"**: sessions are in memory. Restarting the backend clears them (by design). Start again as a guest.
5. **Playwright: "Executable doesn't exist"**: either run `npx playwright install chromium` (needs network access), or point at an existing Chromium: `PW_CHROMIUM_PATH=/path/to/chrome npx playwright test --workers=1` (PowerShell: `$env:PW_CHROMIUM_PATH="C:\path\chrome.exe"`).
6. **Microphone prompt does not appear**: it is requested only when you click "Turn on microphone", and only after you accept the consent notice.
7. **Port already in use**: change `--port` for uvicorn and update `NEXT_PUBLIC_API_BASE_URL` and `ALLOWED_ORIGINS` together.

## Environment variables

Backend (`.env`, git-ignored; names and placeholders only in `.env.example`):

| Variable | Required | Default | Notes |
|---|---|---|---|
| `APP_ENV` | yes | none | `local` \| `dev` \| `demo` |
| `STORE` | no | `memory` | `memory` \| `postgres` (PostgreSQL is **UNVERIFIED**) |
| `DATABASE_URL` | if `STORE=postgres` | empty | |
| `ALLOWED_ORIGINS` | no | `http://localhost:3000` | explicit origins only, no `*` |
| `SESSION_SECRET` | unless `APP_ENV=local` | dev-only placeholder when local | the placeholder is rejected outside local |
| `SESSION_TTL_MINUTES` | no | 120 | **dev default, flagged, not approved** |
| `STT_PROVIDER` `TTS_PROVIDER` `LLM_PROVIDER` | no | `fake` | only `fake` is accepted |
| `STT_API_KEY` `TTS_API_KEY` `LLM_API_KEY` | no | empty | **unused in Phase 1; never read** |
| `MAX_JD_MB` | no | 10 | only exposed through `/config/public` |
| `MAX_SESSIONS_PER_IP`, `MAX_CONCURRENT_SESSIONS` | no | unset | parsed, **not enforced** (abuse controls are Phase 3) |
| `PROVIDER_SPEND_CAP` | no | unset | owner to decide |
| `ENGINE_CONFIG_VERSION` | no | `draft-0` | |
| `LOG_LEVEL` | no | `INFO` | |

Frontend (`frontend/.env.local`): only `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000`). Never put a
secret in a `NEXT_PUBLIC_*` variable.

## Architecture and extension points

```
backend/app
  main.py        app factory, middleware, ROUTER_REGISTRY, exception handlers
  config.py      typed settings, fail-fast messages        errors.py   error envelope + exception types
  api/           health, config_public, sessions, consent, roles, interviews
  session/       HMAC session token (DD-04), response helpers
  content/       roles, levels (+ level-suggestion rule), phases, consent notice copy
  providers/     ports.py (SttPort, TtsPort, LlmPort), factory.py (env-selected), fake/ adapters
  store/         base.py (interface), memory.py, postgres.py (SQLAlchemy), models.py, seed.py
  obs/           JSON logging, request-id middleware
backend/migrations   one Alembic migration for the Phase 1 tables
frontend/src
  app/           / (Landing) and /setup (wizard, validated ?step=)   static export, no server code
  components/    ui (design-system components), layout, landing, setup
  lib/           typed API client (ApiError), config, storage, audio-check helpers
  state/         sessionStorage-backed session store + provider
  styles/        tokens.css (design tokens), globals.css, tokenPairs.ts (contrast pairs)
```

Where **Phase 2** plugs in without restructuring:

- **Provider ports + factory.** `providers/ports.py` defines `SttPort.stream`, `TtsPort.synthesize` and
  `LlmPort.structured(task, schema, input)` with tasks `jd_summary`, `draft_question`, `score_answer`,
  `report_wording`. There is deliberately no task that returns a difficulty or next topic: the deterministic
  engine (a module, not a service) decides those. Add a real adapter by registering it in `providers/factory.py`.
  Real adapters are not approved or chosen.
- **Store interface.** `store/base.py` with `MemoryStore` and `PostgresStore`; one contract suite
  (`backend/tests/integration/test_store_contract.py`) is parametrised over implementations.
- **Router registry.** Append routers (`ws/`, `engine/`, `evaluation/`, `report/`, a question-bank `content`)
  to `ROUTER_REGISTRY` in `main.py`. No existing router needs editing.
- **`config_versions`.** Table and seed (`draft-0`, status draft, no numeric scoring values); each interview stores
  `config_version` and a `config_snapshot`.
- **Error envelope.** `errors.py` builds `{error:{code,message,recoverable,retry_after_s,field}}`; reuse it for
  WebSocket `error` messages.
- **Typed frontend API client.** `frontend/src/lib/api/client.ts`, the one place that calls the backend.
- **Static-export-safe routing.** No dynamic segments. Phase 2 and 3 will use `/interview?id=` and `/report?id=`.

## Fake-service warning

`providers/fake/` adapters are deterministic development fakes (`is_fake = True`, provider name `fake`). They do not
transcribe, synthesise or reason. No real provider, SDK, key, host or database vendor is chosen or called.
Nothing in this build measures or claims accuracy, latency, naturalness or performance.

## Open decisions that touch Phase 1 (not decided here)

Retention period (NFR-05, release gate) · provider-side audio retention (UNVERIFIED) · recovery rule (DR-11, DR-12) ·
skip counting toward topic closure · numeric scoring values (DR-04, DR-08, UNAPPROVED) · speech, LLM, host, database,
tier and region (TD-10 to TD-14, TD-18, TD-19) · sign-in method · token versus relay (ORG-06) · brand name (OQ-10) ·
typed-only start (OQ-03, NOT DECIDED) · single-band level preselection (DR-13, OPEN) · CI tool (TD-11) ·
what counts as a "step" for FND-A1 (DD-21).

See `docs/phase1/` for the traceability matrix, the decisions and issues log (all development decisions are
**NOT APPROVED**) and the verification record. The class B test-speaker recording is **DEFERRED and NOT AUTHORISED**;
no recording path or UI exists.
