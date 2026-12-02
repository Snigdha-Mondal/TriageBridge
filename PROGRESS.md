# PROGRESS.md — TriageBridge Living Memory

## Current Status
- **Active Phase:** Phase 1 — Core Multimodal Extraction (awaiting `P1-6` Product Owner sign-off before starting Phase 2)
- **Autonomy Mode:** Phase-by-phase (build one full phase, verify exit criteria, pause for sign-off)
- **Build / Tests:** `npm run typecheck` passed; `npm test` passed (`2` files, `10` tests); `npm run build` passed (`Next.js 15.5.29`)

## Done
- **2026-12-02:** Initialized DeftBench control plane (`CLAUDE.md`, `AGENTS.md`, `PRD.md`, `ARCHITECTURE.md`, `ENGINEERING_PLAYBOOK.md`, `BACKLOG.md`, `PROGRESS.md`, `docs/`, `skills/triagebridge-core/SKILL.md`, `.claude/skills/`).
- **2026-12-02 (`P1-1`..`P1-5`):**
  - Scaffolded Next.js 15.5.29 + TypeScript + Tailwind CSS v4 + Vitest (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`).
  - Implemented `src/lib/schemas.ts`, `src/lib/gemini.ts`, `src/lib/triagePacket.ts`, `src/app/api/health/route.ts`, and `src/app/api/triage/route.ts`.
  - **Observed verification:**
    - `npm run typecheck` exited `0`.
    - `npm test` (`tests/unit/schemas.test.ts` + `tests/unit/triageRoute.test.ts`): `2 passed`, `10 passed` (covers base64 byte checks, 0-byte audio / >60s / >6 images rejection, missing `source_ref` rejection, `</patient_notes>` escaping, mocked multimodal `POST /api/triage` `200` mapping, and `503` when `GEMINI_API_KEY` is missing).
    - `npm run build` compiled and generated routes `/`, `/_not-found`, `/api/health`, `/api/triage` cleanly.
    - Live `next start -p 3011`: `GET /api/health` returned `200` `{"status":"ok","gemini_configured":false,"fallback_rules_loaded":false}`; `POST /api/triage` returned `503` and logged `{"event":"triage_request","request_id":"req_c5451be4","status":503,"latency_ms":5}` with zero PHI.

## Next
1. **Product Owner Gate (`P1-6`):** Review Phase 1 results; optionally add `GEMINI_API_KEY` to `.env.local` if you want a live `gemini-2.5-flash` smoke call before Phase 2, and approve starting **Phase 2** (`data/interactions_fallback.json`, `src/lib/rxnav.ts`, `src/lib/safetyGate.ts`).

## Decisions Log

| Date | Decision | Rationale | Reference |
| :--- | :--- | :--- | :--- |
| 2026-12-02 | Phase-by-phase autonomy cadence | User selected completing each full phase and pausing for review before moving on | [ENGINEERING_PLAYBOOK.md](./ENGINEERING_PLAYBOOK.md) |
| 2026-12-02 | Two-stage AI + deterministic safety pipeline | Gemini extracts/cites messy inputs; `rxnav.ts` + `safetyGate.ts` enforce clinical interaction & confidence rules | [docs/adr/0001-locked-architecture-and-safety-gate.md](./docs/adr/0001-locked-architecture-and-safety-gate.md) |
| 2026-12-02 | Ephemeral zero-PHI architecture | Eliminates server/cloud PHI liability; keeps MVP focused and privacy-safe | [docs/specs/security-and-privacy.md](./docs/specs/security-and-privacy.md) |
| 2026-12-02 | HL7 FHIR R4 Bundle + QR instead of live EHR OAuth | Proves hospital interoperability in 1 hour without multi-week Epic/Cerner sandbox approvals | [PRD.md](./PRD.md) |
| 2026-12-02 | Extract `buildInitialTriagePacket` into `src/lib/triagePacket.ts` | Next.js 15 App Router `route.ts` rejects non-HTTP named exports during `next build` typecheck | [src/lib/triagePacket.ts](./src/lib/triagePacket.ts) |

## Known Issues & Open Risks
- 🔴 `GEMINI_API_KEY` is not configured in `.env.local` yet; live `gemini-2.5-flash` extraction in `P1-5` is deferred until a key is provided (mocked extraction and live HTTP 503 guardrail verified).
- 🔴 Synthetic sample crisis kit media (`data/sample_kits/`) must be generated/created with zero real PHI before Phase 3 verification.

## Notes for Next Iteration
- Start every session at: `AGENTS.md` -> `ENGINEERING_PLAYBOOK.md` -> `PROGRESS.md` -> `BACKLOG.md`.
- Wait for `P1-6` approval before starting Phase 2 (`P2-1`..`P2-6`).
