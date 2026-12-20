# Phase 1 Verification

Date of the final run: **2026-11-21**. Every result below was produced by running the command shown, in one
final scripted pass (all 12 steps exit code 0) after the last code change. A check that was not run, or could
not run, is marked NOT RUN or SKIPPED. **A SKIPPED check is not a pass.**

Environment: Linux (container), bash. Python 3.13.18, Node v22.23.5, npm 10.9.9, git 2.43.0.
Backend packages: fastapi 0.165.0, uvicorn 0.54.0, pydantic 2.14.4, SQLAlchemy 2.1.9, alembic 1.20.1, pytest 9.2.0,
httpx 0.28.1, ruff 0.17.6, mypy 2.4.1. Frontend: next 16.4.x, react 19.3.1, typescript 6.0.3, eslint 9.39.5,
vitest 5.1.1, @playwright/test 1.65.1, @axe-core/playwright 4.14.0. Browser: Google Chrome for Testing 153.0.8010.12
(pre-installed Chromium, selected with `PW_CHROMIUM_PATH`; Playwright's own download was not used).

## Results

| # | Check | Command (working directory) | Result |
|---|---|---|---|
| 1 | Backend lint | `ruff check .` (`backend`) | PASSED |
| 2 | Backend types (strict) | `mypy app` (`backend`) | PASSED (38 source files) |
| 3 | Backend tests | `pytest -rs -p no:cacheprovider` (`backend`) | PASSED: 72 passed, 7 SKIPPED (see below) |
| 4 | Migration SQL, offline | `alembic upgrade head --sql` (`backend`) | PASSED: 7 tables plus `alembic_version`, no audio table. Also asserted by `test_migration.py` |
| 5 | Frontend lint | `npm run lint` (`frontend`) | PASSED |
| 6 | Frontend types | `npm run typecheck` (`frontend`) | PASSED |
| 7 | Static export build | `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000 npm run build` (`frontend`) | PASSED (also type-checks tests) |
| 8 | Frontend unit and component tests | `npm test` (`frontend`) | PASSED: 7 files, 104 tests |
| 9 | Bundle secret scan | part of `npm test` after a build (`tests/unit/bundle.test.ts`) | PASSED: 3 tests ran against `out/` (checked verbosely; not skipped) |
| 10 | End to end | `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --workers=1 --trace off` (`frontend`) | PASSED: 45 tests |
| 11 | Secret scan | `python3 scripts/scan_secrets.py` | PASSED: 0 findings |
| 12 | Secret scan detects a planted key | `python3 scripts/scan_secrets.py --self-test` | PASSED |
| 13 | `.gitignore` | temporary git repository in the scratchpad with the real `.gitignore` and dummy files, `git check-ignore` | PASSED: `.env`, `.env.local`, `.env.*`, `backend/.env`, `.venv`, `node_modules`, `.next`, `out`, `playwright-report`, `test-results`, `__pycache__` ignored; `.env.example` and `README.md` not ignored |
| 14 | Both servers start | `uvicorn app.main:create_app --factory --port 8000` then `curl /api/v1/health`; `npx next dev` then `GET /` and `/setup/?step=profile` returned 200 | PASSED (during development; the e2e run also starts the backend and the static export) |
| 15 | Screenshots inspected | 28 files in `docs/phase1/evidence/` (7 screens at 1280, 1024, 768, 390). I viewed Landing 1280, Interview set-up 768, Consent 390, Audio check 390, Set-up confirmed 1024 | PASSED after two fixes (see below) |

### SKIPPED in check 3 (7 tests)

| Skipped | Reason |
|---|---|
| 6 store-contract tests parametrised on `postgres` | `DATABASE_URL` not set. **PostgreSQL is UNVERIFIED** |
| 1 concurrency test on the `sqlalchemy-sqlite` harness | The SQLite harness shares one connection across threads, so the test is not meaningful there. The in-memory store (the one that must be thread-safe) **does** run it and passes |

### What the 72 backend tests cover (selected)

Level suggestion at 0, 0.5, 1, 1.5, 2.9, 3, 5.9, 6, 6.5, 30 years and invalid inputs; profile validation (field named in the
error); token signing, expiry and tamper detection; config validation (missing `APP_ENV`, `SESSION_SECRET`, `DATABASE_URL`,
unsupported provider names, `.env.example` parses); fake adapters (determinism, labelling, cancellable TTS); error envelope
shape on every error type, including an unhandled exception (no stack trace); full happy path; `CONSENT_REQUIRED` before
consent; declined consent keeps everything blocked and can be reversed; `UNAUTHENTICATED`, `FORBIDDEN`, `SESSION_EXPIRED`;
disallowed `mode` values; delete-then-verify (404 afterwards, counts-only log); two sessions independent; CORS only for allowed
origins; OpenAPI contains exactly the 13 documented Phase 1 operations; logs contain no names, skills, tokens or secrets; no audio
table, column or file-write call; the `audio-check` body rejects unknown fields; store contract suite on memory and on the SQL path.

### What the 45 end-to-end tests cover (selected)

Full journey Landing to "Set-up confirmed" to "Delete my data" with no unhandled console errors; refresh and back keep data; two
tabs independent; stale or deleted session detected on load; storage-unavailable fallback with notice; consent decline path (no
`getUserMedia` call, no audio request, no media or websocket request, server shows `declined` and no audio check); direct `?step=`
jump to the audio check redirects to consent; the microphone is requested only on a click after consent; microphone denied, no
device, muted, and wrong-device cases each show their own message and block progress; tracks stop when leaving the step; backend
down, 5xx and slow-network states with retry; keyboard-only walk through the whole journey and the delete dialog (Escape returns
focus); axe on every page and state with zero serious or critical violations; responsive checks at 1280, 1024, 768 and 390 px with
no horizontal overflow and 44 px touch targets; disabled mode cards cannot be activated; no sign-in link, no "Start interview"
control, no forbidden claim in the rendered text of any state.

### Defects found and fixed during verification

1. Horizontal overflow at 390 px on the Consent step (document width 616 px). Cause: visually hidden labels inside a scrolling
   stepper escaped its clipping. Fix: the stepper wraps instead of scrolling. Re-verified at all four widths.
2. Full-page screenshots captured the sticky header mid-page. Fix: scroll to the top before each capture. Re-inspected.
3. Earlier fixes listed as ISS-11 to ISS-15 and DD-28, DD-34 in the decisions log.

## Completion-gate evidence (section 9 of the brief)

| Gate line | Evidence |
|---|---|
| Backend and frontend start | checks 14 and 10 |
| Architecture matches section 2 | static export build (7), FastAPI, ports + fakes, store interface with memory and coded PostgreSQL, env config, error envelope; README "Architecture and extension points" |
| Full journey works end to end against the real backend | `journey.spec.ts` (10) |
| Consent gating proven | `test_consent_required_gates`, `consent.spec.ts` (decline path, network log, jump redirect) |
| Level boundary at 1, 3, 6 | `test_levels.py`, `test_level_suggestion_endpoint`, `profileStep.test.tsx`, `content.spec.ts` |
| Delete-then-verify | `test_delete_then_verify`, `journey.spec.ts` |
| Responsive 1280/1024/768/390, screenshots inspected | `responsive.spec.ts`, check 15 |
| Error, loading, empty states, backend down | `states.spec.ts` |
| Axe, contrast, keyboard-only | `a11y.spec.ts`, `contrast.test.ts` (in check 8) |
| Lint, types, build all green | checks 1, 2, 5, 6, 7 |
| No secrets in source, bundle, logs, `.env.example` | checks 9, 11, 12, 13, `test_no_secrets_in_source`, `test_logs_contain_no_pii…` |
| No Phase 2 or 3 behaviour, no unapproved value shown as approved, no forbidden claim | OpenAPI path-set test; forbidden-claim scan in `content.spec.ts`; manual review of copy |
| README and records match what was built | written after the final run |
| Phase 2 can start by adding modules and routes | `ROUTER_REGISTRY`, provider factory, store interface, `config_versions`, typed client documented in the README |

## UNVERIFIED or NOT RUN

| Item | State |
|---|---|
| PostgreSQL store and migration against a real PostgreSQL | **UNVERIFIED**: only offline SQL generation and an in-process SQLite harness (not a PostgreSQL claim) |
| CI workflow (`.github/workflows/ci.yml`) | **NOT RUN** |
| gitleaks | **NOT RUN** (only the local `scan_secrets.py`) |
| Run inside the VS Code GUI | **NOT RUN**: no GUI here. The owner must confirm using the same commands as `.vscode/tasks.json` |
| Clean-machine run and SUB-A1 timing | **NOT RUN** |
| FND-A1 timing by an unseen user | **NOT RUN** (counter exists; the claim is not made) |
| Lighthouse, UX-A1/A2/A5, latency, any real-provider measurement | **NOT RUN** (out of scope for Phase 1) |
| Real microphones, other browsers (Firefox, Safari), screen readers | **NOT RUN**: Chromium with its fake device and scripted mocks only |
| Windows / PowerShell commands | **NOT RUN**: documented in the README, not executed here |
| Node 20 LTS compatibility | **NOT RUN** (Node 22 used) |
