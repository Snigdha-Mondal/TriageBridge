---
name: triagebridge-core
description: Builds, validates, and verifies the TriageBridge multimodal emergency medical handoff pipeline, ensuring strict separation between Gemini extraction and deterministic clinical safety checks.
license: MIT
compatibility: Node.js 20+, Next.js 15, TypeScript, @google/genai
metadata:
  domain: emergency-healthcare-triage
  standard: HL7-FHIR-R4
---

# TriageBridge Core Engineering Skill

## Procedure
1. **Verify Schemas First:** Always read `src/lib/schemas.ts` before modifying extraction prompts or UI components so TypeScript types, Zod validators, and Gemini `responseSchema` stay 100% synchronized.
2. **Enforce Two-Stage Pipeline:**
   - Stage 1 (`src/lib/gemini.ts`): Extract raw entities, timestamps, confidence scores (`0.0–1.0`), and exact `source_ref` citations from multimodal inputs.
   - Stage 2 (`src/lib/rxnav.ts` & `src/lib/safetyGate.ts`): Normalize drug names, run deterministic drug-drug and drug-allergy checks, and compute verification tiers.
3. **Require Human Sign-Off on Uncertainty:** Any medication or allergy with `confidence < 0.75` or any detected document conflict must set `status = "NEEDS_CONFIRM"` and block final QR/FHIR lock until explicitly confirmed by the user.
4. **Maintain Offline Resilience:** Wrap every external NIH RxNav network call in a `3000ms` `AbortController` timeout that falls back cleanly to `data/interactions_fallback.json`.

## Hard Rules
- **NEVER** ask Gemini to determine final drug-drug interaction severity as the sole authority; always run `safetyGate.ts` over extracted generic names.
- **NEVER** persist uploaded images, audio blobs, or patient names to disk, `localStorage`, or an external database.
- **NEVER** fabricate an `rxcui`, dosage, or `last_taken` timestamp when unreadable—mark the field `null` (or `"Unknown — ask caregiver"` where specified by schema) and flag `NEEDS_CONFIRM`.
- **NEVER** emit medical diagnosis or treatment prescriptions in the UI; frame all outputs strictly as structured patient-history reconciliation for clinician review.

## Output
- A deterministic, Zod-validated `TriagePacket` JSON object, an HL7 FHIR R4 `Bundle`, and a verified UI state ready for 1-tap clinician handoff.
