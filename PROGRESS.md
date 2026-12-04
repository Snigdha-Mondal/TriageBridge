# PROGRESS.md — TriageBridge Living Memory

## Current Status
- **Active Phase:** Phase 3 — Verification UI & Sample Crisis Kits (awaiting `P3-6` Product Owner sign-off before starting Phase 4)
- **Autonomy Mode:** Phase-by-phase (build one full phase, verify exit criteria, pause for sign-off)
- **Build / Tests:** `npm run typecheck` passed; `npm test` passed (`5` files, `20` tests); `npm run build` passed (`Next.js 15.5.29`); live server running on `http://localhost:3015`

## Done
- **2026-12-02:** Initialized DeftBench control plane (`CLAUDE.md`, `AGENTS.md`, `PRD.md`, `ARCHITECTURE.md`, `ENGINEERING_PLAYBOOK.md`, `BACKLOG.md`, `PROGRESS.md`, `docs/`, `skills/triagebridge-core/SKILL.md`, `.claude/skills/`).
- **2026-12-02 (`P1-1`..`P1-6`):** Scaffolded Next.js 15 + TypeScript + Tailwind CSS v4 + Vitest; implemented `schemas.ts`, `gemini.ts`, `/api/health`, `/api/triage`; switched to `gemini-3.5-flash-lite` with Product Owner approval and verified live `200 OK` extraction (`2585ms`).
- **2026-12-02 (`P2-1`..`P2-6`):** Authored `data/interactions_fallback.json` (50 pairs + 10 allergy classes), implemented `rxnav.ts` (shared `3000ms` timeout budget + offline fallback) and `safetyGate.ts`, wired into `/api/triage` and `/api/health`; verified `4` test files / `17` tests and live `CRITICAL:Warfarin+Ibuprofen` response.
- **2026-12-04 (`P3-1`..`P3-5`):**
  - Created synthetic non-PHI sample crisis kits in `data/sample_kits/kit_elderly_fall/` (3 JPEG images + 2s WAV + `kit.json`) and `data/sample_kits/kit_pediatric_fever/` (2 JPEG images + 2s WAV + `kit.json`), plus `src/lib/sampleKits.ts` and `GET /api/sample-kits`.
  - Built `src/components/IntakeDropzone.tsx` (up to 6 images with client-side `<canvas>` resize to `1600px`, 60s `MediaRecorder` / audio upload, caregiver notes, language selector, 1-click Sample Kits, consent notice).
  - Built `src/components/InteractionBanner.tsx` (high-contrast red `CRITICAL INTERACTION ALERT` banner + deterministic source badge) and `src/components/VerificationBoard.tsx` (color-coded cards, clickable `Source:` modal, inline edit + 1-tap `Confirm`, conflict resolution, and handoff lock).
  - Assembled `src/app/page.tsx` single-screen ephemeral workspace with `"Clear Session"` reset; synced `docs/specs/api.md` and `docs/specs/ui-design.md`.
  - **Observed verification:** `npm run typecheck` exited `0`; `npm test` passed `5` files / `20` tests; `npm run build` passed (`Next.js 15.5.29`); live server on `http://localhost:3015` returned `GET /` `200` (`HAS_INTAKE=True`) and `GET /api/sample-kits?kit=elderly_fall` `200` (`KIT_IMAGES=3`, `KIT_LOCKED=True`, `KIT_URGENCY=CRITICAL`).
  - **Deferred browser automation (`P3-6`):** Chrome DevTools MCP could not attach (`DevToolsActivePort` missing / Chrome remote debugging not enabled); human click-through at `http://localhost:3015` recommended at `P3-6` sign-off.

## Next
1. **Live Browser Check (`P3-6`):** Verify Sample Crisis Kit loading, red banner, confirmation lock/unlock, source viewer modal, and Clear Session in Chrome, then request Product Owner approval for **Phase 4** (`fhirBuilder.ts`, `FhirQrHandoff.tsx`, 30-fixture benchmark, README/audit).

## Decisions Log

| Date | Decision | Rationale | Reference |
| :--- | :--- | :--- | :--- |
| 2026-12-02 | Phase-by-phase autonomy cadence | User selected completing each full phase and pausing for review before moving on | [ENGINEERING_PLAYBOOK.md](./ENGINEERING_PLAYBOOK.md) |
| 2026-12-02 | Two-stage AI + deterministic safety pipeline | Gemini extracts/cites messy inputs; `rxnav.ts` + `safetyGate.ts` enforce clinical interaction & confidence rules | [docs/adr/0001-locked-architecture-and-safety-gate.md](./docs/adr/0001-locked-architecture-and-safety-gate.md) |
| 2026-12-02 | Ephemeral zero-PHI architecture | Eliminates server/cloud PHI liability; keeps MVP focused and privacy-safe | [docs/specs/security-and-privacy.md](./docs/specs/security-and-privacy.md) |
| 2026-12-02 | HL7 FHIR R4 Bundle + QR instead of live EHR OAuth | Proves hospital interoperability in 1 hour without multi-week Epic/Cerner sandbox approvals | [PRD.md](./PRD.md) |
| 2026-12-02 | Extract packet assembly out of `route.ts` | Next.js 15 App Router `route.ts` rejects non-HTTP named exports during `next build` | [src/lib/safetyGate.ts](./src/lib/safetyGate.ts) |
| 2026-12-02 | Switch extraction model from `gemini-2.5-flash` to `gemini-3.5-flash-lite` | `gemini-2.5-flash` returned `404 NOT_FOUND` for new users on the active API key; `gemini-3.5-flash-lite` verified working with Product Owner approval | [src/lib/gemini.ts](./src/lib/gemini.ts) |
| 2026-12-02 | Shared `3000ms` timeout budget in `verifyMedicationsWithRxNav` | Prevents sequential RxCUI + interaction timeouts from summing to `6000ms` when RxNav hangs | [src/lib/rxnav.ts](./src/lib/rxnav.ts) |
| 2026-12-04 | Serve synthetic sample kits via `GET /api/sample-kits` | Keeps `data/sample_kits/` canonical on disk and runs real offline `safetyGate.ts` over synthetic kits | [src/app/api/sample-kits/route.ts](./src/app/api/sample-kits/route.ts) |

## Known Issues & Open Risks
- None blocking Phase 3; HL7 FHIR R4 Bundle & QR code export are gated to Phase 4 (`P4-1`, `P4-2`).

## Notes for Next Iteration
- Start every session at: `AGENTS.md` -> `ENGINEERING_PLAYBOOK.md` -> `PROGRESS.md` -> `BACKLOG.md`.
- Wait for `P3-6` approval before starting Phase 4 (`P4-1`..`P4-6`).
