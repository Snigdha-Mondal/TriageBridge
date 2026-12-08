# TriageBridge

#### Live URL: [https://triagebridge-1083435956251.us-central1.run.app](https://triagebridge-1083435956251.us-central1.run.app)

## The Problem
- Patients and caregivers arriving at an ER during an emergency rarely carry clean digital records—they bring a bag of partially peeled pill bottles, crumpled discharge papers, and handwritten sticky notes while panicking.
- Elderly, dizzy, unconscious, or non-native-speaking patients struggle to recall exact milligram strengths, frequencies, and last-taken timestamps, costing triage nurses 10–20 critical minutes. 
- Unreconciled medications and unreported allergies cause preventable adverse drug events, duplicate dosing, or contraindicated ER orders. 
- Hospital intake workflows require structured data that stressed families cannot manually format, while cloud health apps create PHI storage liability. 

Hence, I built TriageBridge. It turns a panicked voice memo and a messy bag of pill bottles into a verified, interaction-checked ER triage report in under 5 seconds that saves medcial workers a lot of time to save the patient.

## Chosen Vertical
**Emergency Healthcare & Clinical Triage (Medication Reconciliation)** — specifically bridging chaotic, high-stress emergency department (ED) intake for caregivers, ER triage nurses, and paramedics/community health workers. Families often arrive with a bag of pill bottles, crumpled discharge summaries, handwritten notes, and panicked multilingual explanations, while hospital intake desks require structured, interaction-checked records in minutes.

## Approach and Logic
TriageBridge strictly separates **AI multimodal perception** from **deterministic clinical safety**:
1. **AI for Perception & Structuring Only (`src/lib/gemini.ts`):** `gemini-3.5-flash-lite` reads skewed/glared labels, translates non-English audio/packaging into English clinical terms, detects cross-document contradictions, and outputs strict JSON (`responseSchema`) where every claim carries a `source_ref` citation and confidence score (`0.0–1.0`). Untrusted notes are isolated inside `<patient_notes>` tags to defend against prompt injection.
2. **Deterministic Clinical Verification (`src/lib/rxnav.ts`, `src/lib/safetyGate.ts`):** Extracted drugs are normalized to RxCUIs via NIH RxNav (`3000ms` `AbortController` timeout) with deterministic fallback to `data/interactions_fallback.json` (top 50 critical ER drug-drug pairs + 10 drug-class allergy cross-reactivity rules).
3. **Quantitative Confidence & Sign-Off Gating:**
   - Effective confidence is computed deterministically:
     `effective_confidence = raw_confidence - (0.20 if no RxCUI match) - (0.25 if missing/unclear dosage)`
   - Any item with `effective_confidence < 0.75`, missing frequency/dosage, unrecognized RxCUI, or cross-source contradiction is flagged `NEEDS_CONFIRM` or `CONFLICT` and sets `requires_signoff = true`, locking final FHIR/QR export until a human confirms or edits it.
   - Any severe drug-drug or drug-allergy hit (e.g., `Warfarin + Ibuprofen`, `Penicillin` allergy + `Amoxicillin`) deterministically escalates `triage_urgency` to `CRITICAL`.

## How the Solution Works
TriageBridge runs as a single-screen, three-stage workflow (`src/app/page.tsx`, never a chatbot):
1. **Stage 1 — Messy Multimodal Intake:** The user uploads/captures up to 6 photos, records or uploads up to 60s of audio, and adds optional notes—or clicks a 1-click **Sample Crisis Kit**.
2. **Stage 2 — Extraction, Deterministic Safety Gate & Verification:**
   - `src/app/api/triage/route.ts` enforces payload guardrails (`<= 15 MB`, valid MIME types, non-empty media), calls `extractWithGemini`, validates with `Zod` (`src/lib/schemas.ts`), and runs `runSafetyGate`.
   - High-contrast red `CRITICAL INTERACTION ALERT` banners appear at the top; medications and allergies render color-coded (`VERIFIED`, `NEEDS_CONFIRM`, `CONFLICT`, `CRITICAL_ALERT`) with clickable `Source:` modals and inline edit/confirm controls.
3. **Stage 3 — Interoperable Clinical Handoff:** Once all amber/conflict items are confirmed, TriageBridge unlocks a printable report containing all medications he has taken and allergies that might have caused his condition, along with an offline-scannable QR code encoding the minified summary.

## Assumptions Made
- **Clinical Decision Support Boundary:** TriageBridge is a structured intake and medication-reconciliation assistant, not a diagnostic or prescribing tool; a licensed clinician or caregiver must review and confirm flagged items before medical action.
- **Label & Packaging Availability:** Medications are assumed to have packaging, prescription labels, discharge papers, or verbal descriptions; loose, unmarked pills without labels cannot be safely auto-identified visually and are flagged `NEEDS_CONFIRM`.
- **Offline Interaction Coverage:** When NIH RxNav is unreachable or exceeds the `3000ms` timeout, deterministic safety checks rely on the curated top-50 high-risk emergency interactions and 10 allergy classes in `data/interactions_fallback.json`; rare specialty interactions require live RxNav connectivity.
- **Interoperability Scope (MVP):** Hospital handoff is modeled via standard HL7 FHIR R4 JSON export and scannable QR codes rather than direct OAuth2 SMART-on-FHIR EHR write-back (which requires multi-week hospital sandbox provisioning).
- **Ephemeral Privacy Model:** All processing happens in volatile memory (`<= 15 MB` per request, max 6 images, max 60s audio) with zero database or `localStorage` persistence; closing or clearing the session discards all data.
- **Synthetic Demo & Benchmark Data:** Bundled sample kits (`data/sample_kits/`) and the 30-fixture benchmark (`tests/fixtures/synthetic_30.json`) use strictly fictional identities and zero real PHI.

## Quickstart
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment:
   ```bash
   cp .env.example .env.local
   # Add your server-only GEMINI_API_KEY in .env.local
   ```
3. Run tests and verify build:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
4. Start locally:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` and click **Load Crisis Kit: Elderly Fall** or upload synthetic test media.

## Medical & Prototype Disclaimer
TriageBridge is a clinical intake and medication reconciliation prototype—not an FDA-cleared medical device, diagnostic engine, or prescribing tool. All outputs must be verified by a licensed clinician before medical action. All sample kits in `data/sample_kits/` and fixtures in `tests/fixtures/` use strictly fictional, non-PHI data.


## License
[MIT](./LICENSE)
