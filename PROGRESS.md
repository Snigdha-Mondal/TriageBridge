# PROGRESS.md — TriageBridge Living Memory

## Current Status
- **Active Phase:** Phase 4 — HL7 FHIR R4, QR Handoff, Eval & Polish (MVP complete; committed locally for Product Owner review & `git push`)
- **Autonomy Mode:** Phase-by-phase (Phases 0–4 completed)
- **Build / Tests:** `npm run typecheck` passed; `npm test` passed (`7` files, `23` tests); `npm run build` passed

## Done
- **2026-12-02:** Initialized DeftBench control plane (`CLAUDE.md`, `AGENTS.md`, `PRD.md`, `ARCHITECTURE.md`, `ENGINEERING_PLAYBOOK.md`, `BACKLOG.md`, `PROGRESS.md`, `docs/`, `skills/triagebridge-core/SKILL.md`, `.claude/skills/`).
- **2026-12-02 (`P1-1`..`P1-6`):** Scaffolded Next.js 15 + TypeScript + Tailwind CSS v4 + Vitest; implemented `schemas.ts`, `gemini.ts`, `/api/health`, `/api/triage`; switched to `gemini-3.5-flash-lite` with Product Owner approval and verified live `200 OK` extraction (`2585ms`).
- **2026-12-02 (`P2-1`..`P2-6`):** Authored `data/interactions_fallback.json` (50 pairs + 10 allergy classes), implemented `rxnav.ts` (shared `3000ms` timeout budget + offline fallback) and `safetyGate.ts`, wired into `/api/triage` and `/api/health`; verified `4` test files / `17` tests and live `CRITICAL:Warfarin+Ibuprofen` response.
- **2026-12-04 (`P3-1`..`P3-6`):** Created synthetic non-PHI sample crisis kits (`kit_elderly_fall`, `kit_pediatric_fever`), `/api/sample-kits`, `IntakeDropzone.tsx`, `InteractionBanner.tsx`, `VerificationBoard.tsx`, and `src/app/page.tsx`.
- **2026-12-04 (`P4-1`..`P4-6`):**
  - Implemented `src/lib/fhirBuilder.ts` (`buildFhirBundle` generating `Patient`, `Condition`, `AllergyIntolerance`, `MedicationStatement`, `DetectedIssue`; `buildCompactQrPayload` for offline QR codes).
  - Implemented `src/components/FhirQrHandoff.tsx` (locked while unresolved items exist; unlocks printable ER Triage Card, copy/download HL7 FHIR R4 JSON, and `qrcode` data URL) and wired into `src/app/page.tsx`.
  - Added `tests/unit/fhirBuilder.test.ts`, `tests/fixtures/synthetic_30.json` (30 fixtures across 6 categories), and `tests/unit/benchmark30.test.ts`.
  - Added `README.md`, `LICENSE` (MIT), and `docs/manual-tests/mvp-demo-check.md`; synced `docs/specs/ui-design.md`.
- **2026-12-07 (Monad `design.md` Redesign):**
  - Restyled TriageBridge UI to match the Monad editorial tech-journal design system (`#f6f3f1` Parchment canvas, weight-400 `Newsreader` editorial serif headings + `JetBrains Mono` UI/body typography, `1px` `#cecac8` Ash hairline borders, `40px` card radii, `100px`/`9999px` pill geometry, Ink `#000000` announcement bar, Periwinkle Mist `#cfdaf5` elevated cards, single Lake Blue `#2b59d1` primary CTA, Mint/Gold/Coral/Crimson verification tiers, `PipelineDiagram`, and `FaqAccordion`).
  - Synced `docs/specs/ui-design.md`.
- **2026-12-08 (Print PDF Isolation & Human-Readable QR):**
  - Isolated `@media print` / `print:hidden` across `src/app/page.tsx`, `src/app/globals.css`, and `src/components/FhirQrHandoff.tsx` so printing/saving as PDF outputs only the Verified ER Triage Card and QR Code (no intake, verification board, pipeline diagram, or FAQ).
  - Switched QR payload to `buildReadableQrSummary(packet)` (plain-text clinical summary without raw JSON) with Product Owner approval, and added direct **Download QR (.png)** / **Save QR PNG** download controls.
  - Removed raw FHIR JSON copy/download/viewer buttons from `FhirQrHandoff.tsx` for clinician simplicity (`fhirBuilder.ts` remains intact and unit-tested) and moved `PipelineDiagram` directly after the Hero in `src/app/page.tsx`.
  - Updated `tests/unit/fhirBuilder.test.ts`, `AGENTS.md`, `docs/specs/data-and-schemas.md`, and `docs/specs/ui-design.md`.
- **2026-12-08 (Vercel Build Font Fix):**
  - Switched `src/app/layout.tsx` from `next/font/google` to `next/font/local` with self-hosted Latin WOFF2 files in `src/app/fonts/` (`jetbrains-mono-400.woff2`, `jetbrains-mono-500.woff2`, `newsreader-400.woff2`), eliminating the `next/font/google` build-time regex crash (`TypeError: Cannot read properties of null (reading '1')`) on Vercel.
- **2026-12-08 (Copy Cleanup & TactileButton System):**
  - Removed top Ink announcement bar, hero pill, pipeline outer card/headings, sample-kit/intake helper copy, extra FAQ trailing divider, and extra footer copy (keeping `NOT AN FDA-CLEARED MEDICAL DEVICE`).
  - Updated hero headline to `TriageBridge` and subhead to `Messy reality, verified for emergency triage.`; updated FAQ heading to `Frequently Asked Questions`.
  - Added `@phosphor-icons/react` and `src/components/TactileButton.tsx`, replacing all site buttons across `page.tsx`, `IntakeDropzone.tsx`, `VerificationBoard.tsx`, and `FhirQrHandoff.tsx`.
  - Synced `docs/specs/ui-design.md`.
- **2026-12-08 (Cloud Run Container Prep & Deployment):**
  - Updated `Dockerfile` to explicitly `COPY --from=builder /app/data ./data` so `data/sample_kits/` and `data/interactions_fallback.json` are included in the Next.js `output: "standalone"` runner image (`next.config.ts` `output: "standalone"`, `.dockerignore` excluding `.env*`).
  - Enabled `run.googleapis.com`, `cloudbuild.googleapis.com`, and `artifactregistry.googleapis.com` on billed project `project-6bf2c42f-00a4-40d5-872` (`snigdhapop18@gmail.com`) and granted Cloud Build/Storage/Artifact Registry/Logging roles to `1083435956251-compute@developer.gserviceaccount.com`.
  - Deployed `triagebridge` (`revision triagebridge-00001-x5c`) to `us-central1` at `https://triagebridge-1083435956251.us-central1.run.app` with `GEMINI_API_KEY` injected via ephemeral `--env-vars-file`.
  - **Observed verification:** `GET /` returned `200`, `GET /api/health` returned `{"status":"ok","gemini_configured":true,"fallback_rules_loaded":true}`, `GET /api/sample-kits?kit=elderly_fall` returned `KIT_IMAGES=3` / `CRITICAL`, and live `POST /api/triage` returned `LIVE_TRIAGE_URGENCY=CRITICAL` with `1` deterministic alert.
  - **Observed verification:**
    - `npm run typecheck`: passed (`exit 0`).
    - `npm test`: `7` test files, `23` tests passed (including 30-fixture deterministic benchmark: `100%` critical recall, `0%` false-confidence rate, `100%` FHIR validity).
    - Secret/PHI audit: `0` secret/PHI leaks; `.gitignore` ignores `.env.local`.

## Next
1. Product Owner reviews [docs/manual-tests/mvp-demo-check.md](./docs/manual-tests/mvp-demo-check.md) and runs `git push` when ready.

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
- Browser DevTools automation (`chrome_devtools` MCP) could not attach without Chrome remote debugging enabled; human click-through checklist provided in `docs/manual-tests/mvp-demo-check.md`.
- `benchmark30.test.ts` evaluates the deterministic pipeline across all 30 fixtures; live end-to-end Gemini accuracy over multimodal audio/image variants remains a manual/live-API verification item.

## Notes for Next Iteration
- Start every session at: `AGENTS.md` -> `ENGINEERING_PLAYBOOK.md` -> `PROGRESS.md` -> `BACKLOG.md`.
- Post-MVP roadmap items live in the Master Engineering Guide (SMART-on-FHIR OAuth, Gemini Live follow-up, DailyMed pill imprint lookup).
