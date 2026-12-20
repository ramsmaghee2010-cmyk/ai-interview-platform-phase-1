# Phase 1 Decisions and Issues

Status words follow the project documents: OWNER-APPROVED, working reading, UNAPPROVED, OPEN, BLOCKED, UNVERIFIED.
**Nothing below is OWNER-APPROVED.** Every decision in section 1 is a **DEVELOPMENT DECISION, NOT APPROVED**, and is reversible.

## 1. Development decisions (NOT APPROVED)

### Pre-registered (from the brief)

| ID | Decision | Where |
|---|---|---|
| DD-01 | Styling uses CSS custom properties plus CSS Modules. No Tailwind or UI kit | `frontend/src/styles`, `*.module.css` |
| DD-02 | Visual direction (palette seeds, Space Grotesk + Inter via `@fontsource`, light theme only). A starting direction from the prototype, not an approved brand | `tokens.css` |
| DD-03 | Static-export routing: `/` and `/setup?step=`. `trailingSlash: true`, so URLs look like `/setup/?step=profile` | `next.config.mjs` |
| DD-04 | Session token is a stdlib HMAC-signed token with TTL from `SESSION_TTL_MINUTES` (dev default 120, flagged). Held in `sessionStorage`. `sessions.expires_at` stays null | `session/tokens.py` |
| DD-05 | Response shapes not in API v1.2 defined here: `/consent-notice`, `/roles`, `/config/public`, `GET /interviews/{iid}`, audio-check body. **Also extended `GET /sessions/{sid}`** with `audio_check` and `latest_interview_id` so a refresh can resume. Note for the next API revision | `api/*.py` |
| DD-06 | `selected_level` is an optional field in `PUT profile` (DB Design v1.1 has the column, API v1.2 omits it) | `schemas.py` |
| DD-07 | `voice_id` optional in interview creation (no voices exist) | `schemas.py` |
| DD-08 | Only `mode:"role"`; `jd` and `company_role` return `VALIDATION_FAILED` on field `mode` | `schemas.py` |
| DD-09 | No level is preselected, including for a single eligible band (OPEN in DR-13) | `content/levels.py`, `ProfileStep.tsx` |
| DD-10 | Input limits are dev defaults in one module (name 80, roles 5x60, skills 15x40, custom role 80, years 0 to 50) | `backend/app/constants.py` (mirrored in `frontend/src/lib/config`) |
| DD-11 | Audio-check "no input detected" window is a dev default (4000 ms), served through `/config/public` | `constants.py` |
| DD-12 | The audio check gates the set-up step; no bypass because OQ-03 is NOT DECIDED | `steps.ts`, `AudioStep.tsx` |
| DD-13 | PostgreSQL repository is coded but **UNVERIFIED** (no real `DATABASE_URL` was used) | `store/postgres.py` |
| DD-14 | CI is a GitHub Actions placeholder (TD-11 open) with gitleaks plus the local scan. **Never executed** | `.github/workflows/ci.yml` |
| DD-15 | `.vscode/` tasks, extensions and settings added for convenience | `.vscode/` |
| DD-16 | The `draft-0` seed row holds no numeric scoring values | `store/memory.py`, `models.py` |
| DD-17 | Responsive layout built now at the owner's instruction although S8-04 is TIER TWO. Acceptance not claimed | CSS |
| DD-18 | A declined consent can be reversed within a session (latest decision wins) | `api/consent.py` |
| DD-19 | Editing after confirmation creates a new interview record | `ReviewStep.tsx`, `api/interviews.py` |
| DD-20 | "Delete my data" shows in the footer only while a session exists | `AppFooter` |
| DD-21 | The FND-A1 step and time counter is client-side only, holds no PII and is exposed as `window.__AIP_COUNTER__` for tests. What counts as a "step" is ambiguous (consent and the audio check precede mode selection). **FND-A1 is not claimed** | `state/counter.ts` |

### Added during the build (also NOT APPROVED)

| ID | Decision | Reason |
|---|---|---|
| DD-22 | Store contract tests also run the SQL code path against an **in-process, in-memory SQLite engine** (stdlib; nothing installed, no server, test-only, never a runtime store). It is labelled `sqlalchemy-sqlite` and is **not** a PostgreSQL claim | Gives the SQLAlchemy code real coverage without a database |
| DD-23 | **Six role names and five phase names are UNVERIFIED placeholders** (generic names). Replace with the official lists | Source documents were not available |
| DD-24 | A 500 returns code `INTERNAL_ERROR` (UNVERIFIED code name; the brief lists no 5xx code). The frontend adds client-only codes `NETWORK_ERROR`, `TIMEOUT`, `UNKNOWN` for failures that never reached the server | The envelope must hold for crashes too |
| DD-25 | Profile needs at least one target role and one skill; entries are trimmed, de-duplicated (case-insensitive), control characters rejected | "Five fields, validation" needed concrete rules |
| DD-26 | Years are exact decimals in plain notation (no exponent, NaN or Infinity), at most one decimal place, parsed with `Decimal`, never with float tolerance | Boundary rule at 1, 3, 6 |
| DD-27 | Request bodies reject unknown fields (`extra=forbid`), so no audio-like payload can be submitted to `audio-check` | Data minimisation |
| DD-28 | A boundary level choice is cleared whenever the years text changes, so nothing is ever preselected from an earlier value | Found by an e2e test |
| DD-29 | Completed or reachable steps in the stepper are buttons (back and forward navigation). The Interview and Report stages are non-interactive text | Back navigation needs controls |
| DD-30 | Consent notice version string is `draft-0.1`; a mismatched version in `POST consent` is a `VALIDATION_FAILED` on `notice_version` | Needed a concrete value |
| DD-31 | Backend starts with `uvicorn app.main:create_app --factory` so a bad config fails with a readable message | Setup Guide commands were not available |
| DD-32 | A tiny stdlib `.env` loader (inline `# comments` stripped, never overrides real env vars, never prints values) instead of `python-dotenv` | Dependency allowlist |
| DD-33 | e2e runs the **static export** on port 3100 and the backend on 8100 (separate from dev ports). `PW_CHROMIUM_PATH` may point at an existing Chromium | Tests the real build; this machine's Playwright browser revision differs from the installed one |
| DD-34 | Delete flow treats a 404 on `DELETE` as "already gone" and still verifies | Safe retry after a lost response |
| DD-35 | Audio signal threshold is RMS 0.01 and the speaker test is a 0.6 s, 440 Hz sine tone. Dev defaults, tested only with Chromium's fake device and scripted mocks | |

### Dependency justifications (beyond the allowlist)

| Package | Justification |
|---|---|
| `@types/node`, `@types/react`, `@types/react-dom` | Type declarations required by TypeScript strict mode |
| `@testing-library/jest-dom` | Accessibility-aware DOM matchers for the component tests |
| `@vitejs/plugin-react` | Required by Vitest to compile JSX in component tests |
| `psycopg[binary]` (optional `postgres` extra) | Listed in the allowlist as optional; **not installed** here |

## 2. Document discrepancies

**The approved project documents were not found** in `./docs`, parent folders or anywhere on this machine
(searched for the Hackathon Requirements, PRD, Epics, `project-rules.md`). Phase 1 was built **only from the brief's extract**.
Therefore **no document-to-build comparison could be made**, and the following could not be checked:

- Story text and acceptance criteria (only the brief's "build now" rows were available).
- Exact error-code list, field names and shapes in API Spec v1.2 (the brief's list was used).
- The official six roles, five phases, level labels and consent notice wording.
- Development Setup Guide commands (written from scratch and run).

Inconsistencies and gaps **inside the brief itself** that I handled conservatively:

| # | Observation | Handling |
|---|---|---|
| D-1 | "No new codes" leaves no code for a 5xx | `INTERNAL_ERROR` assumed (DD-24) |
| D-2 | The six roles and five phases are required but not listed | Placeholders (DD-23) |
| D-3 | §3.1 says "Do not render a 'Start interview' button" but the Landing CTA is "Start as guest" | Guest start is the Landing CTA; no "Start interview" control exists anywhere (tested) |
| D-4 | S8-04 is TIER TWO yet responsive is required | Built, acceptance not claimed (DD-17) |
| D-5 | The Implementation Readiness Checklist v1.2 lists consent as ready; Epics v2.2.1 classifies S0-04 as BLOCKED BY OWNER DECISION | Epics v2.2.1 wins: placeholder retention text, release gate closed |
| D-6 | §3.1 says the audio check follows consent, but DD-21 notes consent and the audio check precede mode selection, so "steps" for FND-A1 are ambiguous | Counter built, FND-A1 not claimed |
| D-7 | The brief asks for an "AI disclosure on the Review state" and "Set-up confirmed" status text; neither is defined as exact wording | Wording is mine; marked draft in the notice |
| D-8 | The brief names `mypy` for `app/` but does not set strictness | `strict = true` is used and passes |

## 3. Issues and bugs

Severity: critical, high, medium, low, info. No critical or high defect is known.

| ID | Sev | Status | Issue |
|---|---|---|---|
| ISS-01 | medium | OPEN, UNVERIFIED | PostgreSQL store and Alembic migration never ran against a real PostgreSQL. Only offline SQL generation (`alembic upgrade head --sql`) and the SQLite harness (DD-22) were run |
| ISS-02 | medium | OPEN | CI workflow has never been executed (DD-14) |
| ISS-03 | medium | OPEN | The VS Code GUI run was not done (no GUI available). The owner must confirm the app runs inside VS Code using the same commands as `.vscode/tasks.json` |
| ISS-04 | low | OPEN | Audio check was exercised with Chromium's fake device and scripted mocks only. Real microphones, Bluetooth headsets and Safari/Firefox are untested. The no-signal window and RMS threshold are untuned dev defaults |
| ISS-05 | low | OPEN | Axe checks are automated only. They are not a manual screen-reader audit (UX-A6 not claimed) |
| ISS-06 | low | OPEN | Sessions live in memory; restarting the backend ends all sessions. The browser detects this on load and shows a clear message (tested) |
| ISS-07 | low | OPEN | Session token is in `sessionStorage` (readable by any script on the origin). Accepted under DD-04; relay versus token is OPEN (ORG-06) |
| ISS-08 | low | OPEN | `MAX_SESSIONS_PER_IP`, `MAX_CONCURRENT_SESSIONS` and `PROVIDER_SPEND_CAP` are parsed but not enforced (S7-10 is Phase 3) |
| ISS-09 | low | OPEN | Frontend limits mirror backend constants by hand. The server is authoritative; a drift would only show as a server-side validation message |
| ISS-10 | low | OPEN | Interview and Report stages appear in the progress indicator as "Not available in this build"; wording is mine |
| ISS-11 | info | FIXED | Next.js dev server generated an `AGENTS.md`; removed and disabled via `agentRules: false` |
| ISS-12 | info | FIXED | Missing favicon produced a 404 console error on every page; added `src/app/icon.svg` |
| ISS-13 | info | FIXED | Boundary level choice persisted when years changed (DD-28) |
| ISS-14 | info | FIXED | `.env.example` inline comments broke the `.env` loader; loader now strips them (tested against the real file) |
| ISS-15 | info | FIXED | Delete retry after a lost response failed with 404 (DD-34) |
| ISS-16 | info | FIXED | 390 px overflow on the Consent step (hidden labels inside a scrolling stepper). The stepper now wraps |
| ISS-17 | low | OPEN | Cosmetic: at 1024 px the stepper wraps "Review" onto a second row inside the narrow column |
| ISS-18 | low | OPEN | The consent step states the retention placeholder twice (banner and a section); intentional while the notice is a draft |

## 4. Open owner decisions that touch Phase 1

| Decision | State | Effect on Phase 1 |
|---|---|---|
| Retention period (NFR-05, release gate) | OPEN | Consent notice shows "Not yet decided", `retention.status = UNSET`, visible draft flag. S7-09 gate stays closed |
| Typed-only start (OQ-03) | NOT DECIDED | No bypass of the audio check |
| FND-A1 step definition | OPEN | Counter built; FND-A1 not claimed |
| Single-band level preselection (DR-13) | OPEN | Never preselected |
| Brand name (OQ-10) | OPEN | Working title in one constant (`BRAND_NAME`) |
| CI tool (TD-11) | OPEN | GitHub Actions placeholder |
| Provider-side audio retention | UNVERIFIED | Notice says it is not verified and not guaranteed |
| Sign-in method | OPEN | No sign-in anywhere |
| Speech, LLM, host, database, tier, region (TD-10 to TD-14, TD-18, TD-19) | OPEN | Fakes only; nothing chosen |
| Recovery rule (DR-11, DR-12), skip counting, numeric scoring (DR-04, DR-08), token versus relay (ORG-06) | OPEN / UNAPPROVED | Not used in Phase 1 |
| Official role list, phase names, notice wording | not available to this build | Placeholders (DD-23) |
