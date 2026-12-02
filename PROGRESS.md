# PROGRESS.md — TriageBridge Living Memory

## Current Status
- **Active Phase:** Phase 2 — Deterministic Safety Gate & NIH RxNav (awaiting `P2-6` Product Owner sign-off before starting Phase 3)
- **Autonomy Mode:** Phase-by-phase (build one full phase, verify exit criteria, pause for sign-off)
- **Build / Tests:** `npm run typecheck` passed; `npm test` passed (`4` files, `17` tests); `npm run build` passed

## Done
- **2026-12-02:** Initialized DeftBench control plane (`CLAUDE.md`, `AGENTS.md`, `PRD.md`, `ARCHITECTURE.md`, `ENGINEERING_PLAYBOOK.md`, `BACKLOG.md`, `PROGRESS.md`, `docs/`, `skills/triagebridge-core/SKILL.md`, `.claude/skills/`).
- **2026-12-02 (`P1-1`..`P1-6`):**
  - Scaffolded Next.js 15.5.29 + TypeScript + Tailwind CSS v4 + Vitest.
  - Verified `.env.local` (`GEMINI_API_KEY` present, ignored by `.gitignore`); discovered `gemini-2.5-flash` returned `404 NOT_FOUND` for the API key and obtained Product Owner approval to switch to `gemini-3.5-flash-lite`.
  - Live `POST /api/triage` smoke test against `gemini-3.5-flash-lite` returned `200 OK` in `2585ms` (`meds=2`, `allergies=1`, non-empty `source_ref`).
- **2026-12-02 (`P2-1`..`P2-5`):**
  - Authored `data/interactions_fallback.json` (50 high-risk ER drug-drug interaction pairs, 10 drug-class allergy mappings, and `known_rxcuis` lookup map).
  - Implemented `src/lib/rxnav.ts` with a shared `3000ms` `AbortController` timeout budget across RxCUI + interaction lookups and automatic deterministic fallback.
  - Implemented `src/lib/safetyGate.ts` (effective confidence penalty math, `< 0.75` / missing dosage / missing RxCUI -> `NEEDS_CONFIRM`, conflict tagging, Penicillin/class allergy cross-check, `CRITICAL` urgency escalation, and `requires_signoff` gate).
  - Wired `rxnav.ts` and `safetyGate.ts` into `src/app/api/triage/route.ts` and `src/app/api/health/route.ts` (removed superseded `src/lib/triagePacket.ts`).
  - **Observed verification:** `npm run typecheck` exited `0`; `npm test` passed `4` files / `17` tests (including `rxnavFallback.test.ts` aborting a hanging RxNav mock in `3010ms` and returning `Warfarin + Ibuprofen` `CRITICAL` alert).

## Next
1. **Product Owner Gate (`P2-6`):** Review Phase 2 results and approve starting **Phase 3** (`data/sample_kits/`, `IntakeDropzone.tsx`, `InteractionBanner.tsx`, `VerificationBoard.tsx`, `src/app/page.tsx`).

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

## Known Issues & Open Risks
- 🔴 Synthetic sample crisis kit media (`data/sample_kits/`) must be generated/created with zero real PHI in Phase 3 (`P3-1`).

## Notes for Next Iteration
- Start every session at: `AGENTS.md` -> `ENGINEERING_PLAYBOOK.md` -> `PROGRESS.md` -> `BACKLOG.md`.
- Wait for `P2-6` approval before starting Phase 3 (`P3-1`..`P3-6`).
