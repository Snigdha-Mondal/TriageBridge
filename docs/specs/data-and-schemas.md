# Data, Schemas & Clinical Mapping (`docs/specs/data-and-schemas.md`)

> Sync this file in the same commit whenever `src/lib/schemas.ts`, `src/lib/rxnav.ts`, `src/lib/safetyGate.ts`, `src/lib/fhirBuilder.ts`, or `data/interactions_fallback.json` changes.

## 1. Gemini `responseSchema` vs. Zod Runtime Schema
- `src/lib/schemas.ts` is the single source of truth for TypeScript types and Zod validation.
- Gemini's `responseSchema` in `src/lib/gemini.ts` must match `GeminiExtractionSchema` 1:1.
- Mandatory fields on every medication: `raw_name`, `generic_name`, `dosage`, `confidence`, `source_ref`.
- Zero-Inference rule: if `last_taken` is absent from audio/notes, use `"Unknown — ask caregiver"`; never fabricate an `rxcui` or dosage.

## 2. Deterministic Confidence & Tiering (`src/lib/safetyGate.ts`)
$$\text{effective\_confidence} = \text{gemini\_confidence} - (0.20 \times \mathbb{I}_{\text{no\_rxcui\_match}}) - (0.25 \times \mathbb{I}_{\text{missing\_dosage}})$$

- `VERIFIED`: `effective_confidence >= 0.75` AND valid `rxcui` AND no conflict.
- `NEEDS_CONFIRM`: `effective_confidence < 0.75` OR missing dosage/frequency OR unrecognized drug (`rxcui === null`).
- `CONFLICT`: contradiction across `>= 2` sources.
- `CRITICAL_ALERT`: severe drug-drug or drug-allergy hit; upgrades `triage_urgency` to `CRITICAL`.
- `requires_signoff`: `true` whenever any medication/allergy is `NEEDS_CONFIRM` or any conflict has `requires_human_confirmation === true`.

## 3. NIH RxNav & Offline Fallback (`src/lib/rxnav.ts`, `data/interactions_fallback.json`)
- Wrap all RxNav fetches in an `AbortController` with a `3000ms` timeout.
- On timeout, HTTP error, or offline environment, query `data/interactions_fallback.json` (curated top 50 high-risk emergency interactions, e.g., Warfarin+Ibuprofen/Aspirin, Nitroglycerin+Sildenafil, Lithium+NSAIDs, plus drug-class allergy mappings like Penicillin -> Amoxicillin/Ampicillin).
- Tag each alert with `verification_source`: `"NIH_RXNAV_DETERMINISTIC"` or `"LOCAL_FALLBACK_DETERMINISTIC"`.

## 4. HL7 FHIR R4 Bundle (`src/lib/fhirBuilder.ts`)
- Generates a deterministic FHIR R4 `Bundle` (`type: "document"` or `"collection"`) containing:
  - `Patient` (ephemeral synthetic/anonymous reference ID)
  - `Condition` (from `chief_complaint`)
  - `MedicationStatement` (one per verified/confirmed medication, carrying `rxcui` coding when present)
  - `AllergyIntolerance` (one per allergy)
  - `DetectedIssue` (one per `interaction_alerts` entry)
- Zero `undefined` required FHIR fields; validated by unit tests.

## 5. Offline QR Summary (`buildReadableQrSummary`)
- Encodes a clean, plain-text human-readable clinical summary (`TRIAGEBRIDGE ER PACKET`, `URGENCY`, `COMPLAINT`, `ALLERGIES`, `CRITICAL ALERTS`, `MEDICATIONS` with dosage/frequency/last-taken/RxCUI) so any smartphone camera displays a readable handoff summary offline without raw JSON syntax.
