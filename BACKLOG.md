# BACKLOG.md — TriageBridge Phased Plan

> Work strictly in phase order. Do not start a task whose dependencies are incomplete.
> Items marked `🔒` require Product Owner approval before starting or closing.

---

## Phase 0: DeftBench Control Plane (Setup)
**Exit Goal:** All control docs, specs, ADR, backlog, progress log, and skills exist and are reviewed by the Product Owner.
- [x] `P0-1` Create front-door (`CLAUDE.md`, `AGENTS.md`), `PRD.md`, `ARCHITECTURE.md`, `ENGINEERING_PLAYBOOK.md`
- [x] `P0-2` Create `BACKLOG.md`, `PROGRESS.md`, `docs/README.md`, `docs/specs/*`, `docs/adr/0001-*`, and skills
- [x] `P0-3` 🔒 **Human Review Gate:** Product Owner reviews DeftBench docs & approves Phase 1 kickoff (including Phase 1 npm dependencies)

---

## Phase 1: Core Multimodal Extraction (`0–6h`)
**Exit Goal:** `POST /api/triage` accepts images + audio + notes, calls `gemini-3.5-flash-lite` with strict `responseSchema`, validates via Zod, and returns a valid `TriagePacket` JSON in `< 6s` with `GET /api/health` returning `200 OK`.

- [x] `P1-1` 🔒 **Dependency & Scaffold Approval:** Approve exact npm packages (`next`, `react`, `typescript`, `tailwindcss`, `@google/genai`, `zod`, `qrcode`, `vitest`) and scaffold Next.js 15 App Router project + `.gitignore` + `.env.example`
- [x] `P1-2` Implement `src/lib/schemas.ts` (Zod schemas & TypeScript types for `TriageRequest`, `GeminiExtraction`, `TriagePacket`, and bounds: `<= 15MB`, `<= 6` images, `<= 60s` audio)
- [x] `P1-3` Implement `src/lib/gemini.ts` (`@google/genai` client, `gemini-2.5-flash`, production system prompt with untrusted-input isolation, strict `responseSchema`)
- [x] `P1-4` Implement `src/app/api/health/route.ts` and `src/app/api/triage/route.ts` (input MIME/size guardrails, Gemini call, Zod parse, anonymized latency-only logging)
- [x] `P1-5` Verify Phase 1 end-to-end with sample non-PHI payload & unit tests for Zod validation / guardrail rejections
- [x] `P1-6` 🔒 **Phase 1 Exit Sign-Off:** Demonstrate Phase 1 exit goal and get Product Owner approval to begin Phase 2

---

## Phase 2: Deterministic Safety Gate & NIH RxNav (`6–12h`)
**Exit Goal:** Extracted medications are normalized via NIH RxNav (`3000ms` timeout) with automatic fallback to `data/interactions_fallback.json`; `safetyGate.ts` deterministically enforces confidence downgrades, allergy cross-checks, and sign-off locks; all unit tests pass.

- [x] `P2-1` Author `data/interactions_fallback.json` (curated top 50 high-risk ER drug-drug pairs + drug-class allergy mappings such as Penicillin -> Amoxicillin/Ampicillin)
- [x] `P2-2` Implement `src/lib/rxnav.ts` (NIH RxNav RxCUI lookup + interaction endpoint with `3000ms` `AbortController` timeout and deterministic fallback)
- [x] `P2-3` Implement `src/lib/safetyGate.ts` (effective confidence formula, `< 0.75` -> `NEEDS_CONFIRM`, conflict enforcement, allergy cross-check, urgency escalation, `requires_signoff` flag)
- [x] `P2-4` Wire `rxnav.ts` + `safetyGate.ts` into `src/app/api/triage/route.ts`
- [x] `P2-5` Write and run Phase 2 unit tests (`safetyGate.test.ts`, `rxnavFallback.test.ts`, prompt-injection & malformed media guardrails)
- [x] `P2-6` 🔒 **Phase 2 Exit Sign-Off:** Demonstrate deterministic fallback + safety-gate test results and get approval for Phase 3

---

## Phase 3: Verification UI & Sample Crisis Kits (`12–18h`)
**Exit Goal:** Single-screen UI supports photo/audio/note upload (with client-side image compression) AND 1-click Sample Crisis Kits; displays color-coded verification tiers, source citations, red critical banners, and blocks export until `NEEDS_CONFIRM` / `CONFLICT` items are confirmed.

- [x] `P3-1` Build synthetic non-PHI demo assets in `data/sample_kits/` (`kit_elderly_fall` with Warfarin+Ibuprofen + sticky-note conflict, `kit_pediatric_fever` with Penicillin+Amoxicillin alert)
- [x] `P3-2` Implement `src/components/IntakeDropzone.tsx` (up to 6 images with `<canvas>` resize to `1600px`, audio recorder/upload up to 60s, notes, 1-click Sample Kit loader, consent disclaimer)
- [x] `P3-3` Implement `src/components/InteractionBanner.tsx` (high-contrast red `CRITICAL_ALERT` banner with mechanism and verification source)
- [x] `P3-4` Implement `src/components/VerificationBoard.tsx` (Green/Amber/Orange cards, clickable `source_ref`, inline dosage edit, 1-tap Confirm, side-by-side conflict resolver)
- [x] `P3-5` Assemble `src/app/page.tsx` single-screen intake -> verification -> handoff state machine (ephemeral memory only, "Clear Session" reset)
- [x] `P3-6` 🔒 **Phase 3 Exit Sign-Off:** Verify 1-click Sample Kit + confirmation lock flow in real browser and get approval for Phase 4

---

## Phase 4: HL7 FHIR R4, QR Handoff, Eval & Polish (`18–24h`)
**Exit Goal:** Valid HL7 FHIR R4 `Bundle` and scannable QR code unlock after sign-off, `fhirBuilder.test.ts` + 30-fixture benchmark run cleanly, `npm run build` passes with zero errors, and manual demo script is verified.

- [x] `P4-1` Implement `src/lib/fhirBuilder.ts` (deterministic HL7 FHIR R4 `Bundle` with `Patient`, `Condition`, `MedicationStatement`, `AllergyIntolerance`, and `DetectedIssue`)
- [x] `P4-2` Implement `src/components/FhirQrHandoff.tsx` (printable ER Triage Card, copyable FHIR JSON viewer, offline-scannable QR code gated by `requires_signoff === false`)
- [x] `P4-3` Write `tests/unit/fhirBuilder.test.ts` and verify full `npm test` + `npm run build`
- [x] `P4-4` 🔒 **30-Fixture Benchmark Run:** Create `tests/fixtures/synthetic_30.json` and execute evaluation against target recall/latency/false-confidence metrics *(Deterministic pipeline benchmark across all 30 fixtures passed via `tests/unit/benchmark30.test.ts`: 100% critical recall, 0% false confidence, 100% FHIR validity)*
- [x] `P4-5` Finalize `README.md`, `LICENSE`, `docs/manual-tests/mvp-demo-check.md`, and run secret/PHI audit before any git push
- [x] `P4-6` 🔒 **Phase 4 Final Release Sign-Off:** Product Owner reviews final demo & release checklist *(Approved with commit request; ready for Product Owner push)*
