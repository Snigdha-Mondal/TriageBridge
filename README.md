# TriageBridge

> Turn messy pill bottles, crumpled discharge summaries, handwritten caregiver notes, and multilingual voice memos into verified ER triage cards, deterministic interaction alerts, HL7 FHIR R4 payloads, and offline-scannable QR codes—with zero server-side PHI persistence.

## Why TriageBridge?
- **Multimodal Intake:** Simultaneous photos (client-side resized to max `1600px`), voice memo (`<= 60s`), and caregiver notes, plus 1-click **Sample Crisis Kits** for offline/no-mic demos.
- **Perception vs. Clinical Safety Separation:** `gemini-3.5-flash-lite` extracts and cites `source_ref` evidence with strict `responseSchema`; deterministic TypeScript (`src/lib/rxnav.ts`, `src/lib/safetyGate.ts`) normalizes RxCUIs (`3000ms` timeout + `data/interactions_fallback.json`) and enforces confidence/conflict sign-off locks (`< 0.75` -> `NEEDS_CONFIRM`).
- **Clinical Interoperability:** Generates standard HL7 FHIR R4 `Bundle` JSON (`Patient`, `Condition`, `AllergyIntolerance`, `MedicationStatement`, `DetectedIssue`) and an offline-scannable QR code once human sign-off is complete.
- **Ephemeral Zero-PHI Architecture:** No database, no `localStorage` PHI, no third-party telemetry, and anonymized request-ID/latency-only server logs.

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

## Engineering Control Plane
Built iteratively using the DeftBench AI Agent Loop ([AGENTS.md](./AGENTS.md), [ENGINEERING_PLAYBOOK.md](./ENGINEERING_PLAYBOOK.md), [PRD.md](./PRD.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [BACKLOG.md](./BACKLOG.md), [PROGRESS.md](./PROGRESS.md)).

## License
[MIT](./LICENSE)
