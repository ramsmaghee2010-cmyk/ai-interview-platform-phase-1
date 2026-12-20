# Phase 1 Traceability

Source of classification: Epics and User Stories v2.2.1 (as quoted in the Phase 1 brief). **The project documents
were not present on disk**, so story text, acceptance criteria and IDs are taken only from the brief's extract.
Status words: IMPLEMENTED, PARTIAL, BLOCKED, DEFERRED. "READY TO BUILD" means build and test locally; it does not
mean final acceptance. No story below is claimed as accepted.

Test names refer to files under `backend/tests/` (pytest) and `frontend/tests/` (vitest `unit/`, Playwright `e2e/`).

## Stories in scope

| Story | Official IDs | Class (v2.2.1) | Status | Implemented in | Verified by | Remains |
|---|---|---|---|---|---|---|
| S9-01 Repo, CI, run-from-README | SUB-01, SUB-A1 | READY | PARTIAL | `README.md`, `.env.example`, `.github/workflows/ci.yml`, `backend/app/config.py`, `scripts/scan_secrets.py`, `.vscode/` | `test_config_providers.py` (missing-variable errors, `.env.example` parses), scan self-test | SUB-A1 timing on a clean machine (owner measures); hosted run (S9-08); CI file never executed |
| S9-02 Provider config by env | SUB-02, NFR-06 | READY | IMPLEMENTED (Phase 1 scope) | `backend/app/providers/factory.py`, `config.py`, `api/config_public.py` | `test_config_providers.py` (unsupported provider fails startup, labelled fakes), `test_api_flow.py::test_public_endpoints_and_headers` | Real adapters (not approved, not chosen) |
| S9-09 Fake adapter harness | SUB-02, NFR-07 | READY | PARTIAL | `providers/ports.py`, `providers/fake/*`, `store/{base,memory,postgres,models}.py` | `test_config_providers.py` (determinism, cancellable TTS), `test_store_contract.py` | AC2 (full interview loop offline) is Phase 2. PostgreSQL repo coded, UNVERIFIED |
| S9-10 Session observability | NFR-07 | READY | PARTIAL | `backend/app/obs/*` | `test_contract_and_hygiene.py::test_logs_contain_no_pii_tokens_or_secrets`, `test_request_id_propagated` | Per-turn latency, scores, reasons, export (Phase 2) |
| S9-12 AI disclosure | NFR-08 | READY | PARTIAL | `frontend/src/lib/config`, `Landing.tsx`, `ConsentStep.tsx`, `ReviewStep.tsx`, `AppFooter` | `content.spec.ts` (Landing disclosure, review) | Re-verify on the interview screen (Phase 2) |
| S8-01 Design system | UX-01 | READY | PARTIAL | `styles/tokens.css`, `components/ui/*`, `components/layout/*` | `contrast.test.ts`, `components.test.tsx` | Interview and Report screens |
| S8-02 Navigation and progress | UX-02 | READY | PARTIAL | `components/setup/SetupWizard.tsx`, `ui/Surfaces.tsx` (Stepper, ProgressIndicator) | `content.spec.ts::progress indicator…`, `components.test.tsx` | Transitions to later screens. Motion is 200 ms or less (tokens, tested) |
| S8-05 Accessibility | UX-05, UX-A6 | READY | PARTIAL | tokens, `ui/*`, `ErrorSummary`, skip link, `lang` | `a11y.spec.ts` (axe on every page and state, keyboard-only walk, landmarks, titles), `contrast.test.ts` | Captions backed by transcript (Phase 2). Axe is automated only, not a manual audit |
| S8-06 Loading, empty, error | UX-06, UX-A4 | READY | PARTIAL | `ui/Feedback.tsx`, `lib/useAsyncResource.ts`, step components | `states.spec.ts` (backend down, 5xx, slow network, empty, validation) | Later screens |
| S8-07 Back and refresh protection | UX-07, FND-A4 | READY | PARTIAL | `state/AppProvider.tsx`, `state/sessionStore.ts`, `lib/storage.ts` | `persistence.spec.ts`, `sessionStore.test.ts` | Guard during an active interview (Phase 2) |
| S8-04 Responsive layout | UX-04, UX-A3 | **TIER TWO** | PARTIAL (built at the owner's instruction, **acceptance not claimed**) | CSS modules, tokens | `responsive.spec.ts` (1280/1024/768/390, no overflow, 44 px targets, screenshots in `evidence/`) | UX-A3 formal check |
| S0-01 Guest start | FND-01, FND-A1 | READY | IMPLEMENTED | `Landing.tsx`, `api/sessions.py`, `state/counter.ts` | `journey.spec.ts`, `test_api_flow.py::test_happy_path` | FND-A1 timing by an unseen user (counter exists, DD-21; not claimed) |
| S0-02 Candidate profile | FND-02, FND-A4 | READY | IMPLEMENTED | `ProfileStep.tsx`, `api/sessions.py`, `content/levels.py`, `api/schemas.py` | `test_levels.py`, `test_profile_validation`, `test_level_suggestion_endpoint`, `profileStep.test.tsx`, `content.spec.ts::level boundary UI` | None in scope. Single-band preselection stays OPEN (not preselected) |
| S0-04 Consent gate | FND-04, FND-A3, NFR-05 | **BLOCKED BY OWNER DECISION** | PARTIAL (placeholder) | `content/consent.py`, `api/consent.py`, `ConsentStep.tsx` | `test_consent_required_gates`, `test_decline_blocks_and_can_be_reversed`, `consent.spec.ts` | Final notice text. Retention shows "Not yet decided" (`status:UNSET`). Release gate S7-09 stays closed |
| S0-03 Audio check (after consent) | FND-03, FND-A2, FND-A3 | READY | PARTIAL | `AudioStep.tsx`, `useAudioCheck.ts`, `lib/audio/audioCheck.ts`, `api/consent.py` | `audio.spec.ts` (denied, no device, muted, wrong device, success, tracks stop), `consent.spec.ts` | Typed-answer offer on denial (Phase 2, S4-09). Tested only with Chromium's fake device and scripted mocks, not real hardware |
| S2-01 Role catalogue and custom role | ROL-01 | READY | PARTIAL | `content/roles.py`, `api/roles.py`, `InterviewSetupStep.tsx` | `test_custom_role`, `content.spec.ts::custom role…` | Domain-restricted questions and coherent custom-role interview (Phase 2). The six role names are UNVERIFIED placeholders |
| S2-02 Experience levels | ROL-02 | READY | PARTIAL | `content/levels.py`, `InterviewSetupStep.tsx` | `test_api_flow.py`, `journey.spec.ts` | Feeding starting difficulty (ADP-02, Phase 2) |
| S2-04 Five-phase structure | ROL-04 | READY | PARTIAL | `content/phases.py`, `api/interviews.py` (stored in `config_snapshot`) | `test_happy_path` (5 phases), `DoneState` | State machine, per-phase status (Phase 2). Phase names are UNVERIFIED placeholders |
| S2-05 Duration choice | ROL-05 | READY | PARTIAL | `constants.py`, `InterviewSetupStep.tsx`, `api/schemas.py` | `test_interview_input_validation`, `journey.spec.ts` | Timer, ±10% check, time-governed allocation (Phase 2) |
| S7-06 Delete my data | TRU-07, TRU-A7, NFR-05 | READY | PARTIAL | `api/sessions.py` DELETE, `store/*`, `DeleteDataButton` | `test_delete_then_verify`, `test_delete_cascades_and_logs_counts_only`, `journey.spec.ts` | Extends to JD, transcripts, report (later phases); Report placement (Phase 3) |
| S7-07 Secrets stay on the backend | TRU-07, TRU-A6, NFR-06 | READY | PARTIAL | `config.py`, `.gitignore`, `scripts/scan_secrets.py`, frontend reads only `NEXT_PUBLIC_API_BASE_URL` | `bundle.test.ts`, `test_no_secrets_in_source`, scan self-test | WebSocket ticket (Phase 2) |
| S7-09 Retention statement and data minimisation | NFR-05 | **BLOCKED BY OWNER DECISION** | PARTIAL | `store/models.py` (no audio table or column), migration | `test_no_audio_table_column_or_write_path`, `test_audio_check_stores_booleans_only`, `test_migration.py` | The retention statement itself |
| S7-02 No fabrication | TRU-02, TRU-03 | READY | PARTIAL (copy rule only, **not claimed**) | all UI copy | `content.spec.ts::no sign-in, no Start interview, no forbidden claims…` | AI-content behaviour (Phase 2) |

## Lists

**Implemented (3):** S9-02 (Phase 1 scope), S0-01, S0-02.

**Partially implemented (20):** S9-01, S9-09, S9-10, S9-12, S8-01, S8-02, S8-05, S8-06, S8-07, S8-04 (tier two, acceptance not claimed),
S0-04 (placeholder), S0-03, S2-01, S2-02, S2-04, S2-05, S7-06, S7-07, S7-09, S7-02 (copy rule only). What is left is in the table above.

**Blocked:**
- By owner decision, built only as far as the brief allows: S0-04 (final notice text, retention), S7-09 (retention statement).
- By owner decision, not built: S3-02, S3-03 (no company fact exists), S5-05 (recovery rule not decided).
- By external provider, not built: S4-03, S4-04, S4-05, S4-07, S4-08, S9-07, S9-08.

**Deferred:**
- Phase 2: S1-* (JD processing), S2-03, S3-01, S3-04, S4-* (voice and interview screen), S5-* (engine, scoring, question model), S7-01, S7-03, S7-04, S7-05, S7-08, S8-03, voice selection and preview.
- Phase 3: S6-* (report), S7-10 (abuse and cost controls), S8-09 (UX evidence), S9-03, S9-04, S9-05.
- Tier two: S0-05 (sign-in), S8-08 (dark theme), S2-06 (focus areas), S9-11 (browser messaging).
- Class B test-speaker recording: **DEFERRED and NOT AUTHORISED**; no recording path or UI exists.
