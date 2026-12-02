# PRD.md — TriageBridge Product Requirements

## 1. One-Line Pitch
**TriageBridge** turns a panicked voice memo and a messy bag of pill bottles into a verified, interaction-checked ER triage packet and HL7 FHIR R4 payload in under 5 seconds.

## 2. The Problem
- **Chaotic intake under stress:** Families arriving at an ER or urgent care clinic rarely carry clean digital health records—they arrive with pill bottles, crumpled discharge summaries, handwritten caregiver notes, and panic.
- **High-friction verbal handoffs:** When patients are dizzy, elderly, non-native speakers, or unconscious, caregivers struggle to recall exact dosages, last-taken timestamps, and allergies—costing triage nurses 10–20 critical minutes.
- **Dangerous medication blindness:** Unreconciled medications cause preventable adverse drug events (ADEs), duplicate dosing, or contraindicated ER orders (e.g., NSAIDs for a patient on Warfarin).
- **Rigid clinical systems:** Hospital EHRs and HL7 FHIR intake portals require strict, structured fields that stressed humans cannot type or format during an emergency.

## 3. Target Users & Personas
1. **Maya (42) — Family Caregiver:** Arriving late at night with her dizzy 76-year-old father, 4 partially peeled pill bottles, an old cardiology discharge sheet, a handwritten sticky note (*"stopped the blue pill Tuesday"*), and a rushed 15-second voice memo.
2. **Nurse Elena (34) — ER Triage Nurse:** Night shift with 14 waiting patients; needs rapid translation and verification of foreign-language packaging and fast caregiver speech without manual EHR re-keying.
3. **Mateo (29) — Rural Paramedic / Community Health Worker:** Low-connectivity transport; needs immediate high-risk drug-drug interaction checks and a compact, verifiable handoff summary for the receiving hospital.

## 4. MVP Scope (Features A–E)

### A. Multimodal Messy Intake Dropzone
- Accepts simultaneous upload/camera capture of up to 6 images (`JPEG`, `PNG`, `WEBP`, client-side resized to max `1600px` longest edge) + 1 voice memo (`WAV`, `MP3`, `WEBM`, max `60s`) + optional free-text notes.
- Ships with 1-click **"Load Sample Crisis Kit"** buttons (synthetic non-PHI images + audio + notes) for offline or no-mic demos.

### B. Gemini Multimodal Extraction & Reconciliation Engine
- Single-pass `gemini-3.5-flash-lite` extraction using strict `responseSchema` producing `triage_urgency`, `chief_complaint`, `allergies[]`, `medications[]`, and `conflicts[]`.
- Every extracted item cites a concrete `source_ref` (e.g., `img_1 pill bottle` or `audio 0:04-0:11`).
- Translates non-English audio/packaging into English clinical terms while preserving `raw_name` verbatim.
- Detects cross-source contradictions (e.g., discharge paper vs. handwritten sticky note) and flags them in `conflicts[]`.

### C. Deterministic Verification & Interaction Gate
- Normalizes extracted active ingredients via NIH RxNav REST API (`rxcui` + `interaction/list.json`) with a hard `3000ms` timeout.
- Automatically falls back to curated local `data/interactions_fallback.json` (top 50 high-risk ER drug-drug & drug-class allergy pairs) when offline or rate-limited.
- Deterministic `safetyGate.ts` cross-checks allergies vs. drug classes (e.g., Penicillin -> Amoxicillin) and applies confidence thresholds (`effective_confidence < 0.75` -> `NEEDS_CONFIRM`).

### D. Human-in-the-Loop Verification UI
- Single-screen verification board (never a chatbot) color-coded by tier:
  - Green (`VERIFIED`)
  - Amber (`NEEDS_CONFIRM`) with inline dosage/frequency editing and 1-tap **Confirm**
  - Orange/Red (`CONFLICT`) showing contradictory sources side-by-side
  - Red Banner (`CRITICAL_ALERT`) for severe drug-drug or drug-allergy hits
- Blocks final QR/FHIR handoff lock while any `NEEDS_CONFIRM` or `CONFLICT` item remains unresolved.

### E. HL7 FHIR R4 Export & Scannable QR Handoff
- Generates a valid HL7 FHIR R4 `Bundle` (`Patient`, `Condition`, `MedicationStatement`, `AllergyIntolerance`, and `DetectedIssue` when alerts exist).
- Renders a printable/copyable ER Triage Card and an offline-scannable QR code encoding the minified verified JSON summary.

## 5. Non-Functional Boundaries & Out of Scope

### Hard Constraints
- **Max request payload:** `15 MB` total; max `6` images; max `60s` audio.
- **Latency ceiling:** `< 8s` end-to-end (`< 3s` timeout on NIH RxNav before fallback).
- **Zero PHI persistence:** Ephemeral in-memory session only; no database, no `localStorage` PHI, no third-party analytics/session replay.
- **Synthetic assets only:** All bundled fixtures and sample kits must use fictional identities and zero real patient data.

### Explicitly Out of Scope (MVP)
- Live Epic/Cerner SMART-on-FHIR write-back or OAuth EHR integration.
- Conversational chat UI or symptom-checker / diagnostic advice.
- Prescribing, dosing recommendations, or autonomous treatment decisions.
- Pill imprint vision identification for loose, unmarked pills without packaging.

## 6. Acceptance Bar & Benchmark Targets
- **Definition of Done (MVP):**
  1. End-to-end multimodal upload (>= 2 photos + 1 audio clip) produces a verified `TriagePacket` in `< 8s`.
  2. Every extracted medication and allergy displays a non-empty `source_ref`.
  3. At least 1 high-risk drug pair deterministically triggers a red `CRITICAL_ALERT` banner.
  4. QR/FHIR export lock prevents finalizing while any `NEEDS_CONFIRM` or `CONFLICT` item is unresolved.
  5. 1-click Sample Crisis Kit works without microphone or external RxNav network access.
  6. `npm test` and `npm run build` pass with zero TypeScript errors.
- **30-Fixture Evaluation Targets (`tests/fixtures/synthetic_30.json`):**
  - Medication extraction recall: `>= 92%` on legible/non-obscured labels
  - Critical interaction detection recall: `100%` once drugs are extracted
  - False-confidence rate (`VERIFIED` on blurred/wrong dosage): `< 5%`
  - Median end-to-end latency: `< 5.5s`
  - PHI / secret leak rate: `0%`
