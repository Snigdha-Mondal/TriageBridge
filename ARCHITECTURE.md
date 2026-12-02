# ARCHITECTURE.md — TriageBridge Technical Architecture

## 1. Core Architectural Principle
**Gemini perceives, translates, and structures messy human reality; deterministic code normalizes identifiers, checks clinical interactions, validates schemas, and enforces safety gates.**

| Responsibility | Handled By | Rationale |
| :--- | :--- | :--- |
| Reading skewed/blurry labels & handwritten notes | **Gemini 3.5 Flash-Lite (Vision)** | Handles orientation, glare, handwriting, partial text |
| Transcribing panicked or multilingual voice memos | **Gemini 3.5 Flash-Lite (Audio)** | Extracts symptoms, timestamps, medications from raw audio |
| Detecting cross-document contradictions | **Gemini 3.5 Flash-Lite (Reasoning)** | Semantic comparison across images, audio, and text |
| Validating JSON structure & required types | **Deterministic (`Zod`)** | Zero tolerance for malformed or missing fields |
| Drug-drug & drug-allergy interaction checking | **Deterministic (`rxnav.ts` + local fallback)** | LLMs must never be the sole clinical safety authority |
| Confidence tiering & export gating | **Deterministic (`safetyGate.ts`)** | Enforces `effective_confidence < 0.75` lock |
| HL7 FHIR R4 Bundle & QR generation | **Deterministic (`fhirBuilder.ts`)** | Strict standard compliance without hallucinated fields |

## 2. System Data Flow

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                        USER / CAREGIVER / NURSE UI                          │
│  [Camera / Photos] + [Voice Memo] + [Notes]   OR   [1-Click Sample Kit]     │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │ Client-side image resize + base64
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                     NEXT.JS API ROUTE (/api/triage)                         │
│  1. Input Guardrails (MIME check, size <= 15MB, count/duration bounds)      │
│  2. Gemini 3.5 Flash-Lite Multimodal Call (Strict responseSchema JSON)     │
│  3. Zod Schema Validator (Rejects malformed LLM output cleanly)             │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │ Validated Extraction JSON
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                  DETERMINISTIC VERIFICATION PIPELINE                        │
│  ┌──────────────────────────┐       ┌────────────────────────────────────┐  │
│  │ NIH RxNav REST API       │──────►│ Local Fallback Interaction Matrix  │  │
│  │ (RxCUI + Interactions)   │ fail/ │ (data/interactions_fallback.json)  │  │
│  └────────────┬─────────────┘ >3s   └─────────────────┬──────────────────┘  │
│               └───────────────────┬───────────────────┘                     │
│                                   ▼                                         │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ Deterministic Safety & Confidence Gate (safetyGate.ts)                │  │
│  │ - effective_confidence = raw - 0.20(no rxcui) - 0.25(missing dosage)  │  │
│  │ - Flags < 0.75 as NEEDS_CONFIRM; upgrades urgency on critical alerts  │  │
│  │ - Cross-checks allergies vs drug classes (e.g. Penicillin->Amoxicil)  │  │
│  │ - Sets requires_signoff = true while unresolved items remain          │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │ Verified TriagePacket
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         ACTION & HANDOFF LAYER                              │
│  [1-Tap Confirm UI] ──► [ER Triage Card] + [HL7 FHIR R4 JSON] + [QR Code]   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 3. Repository Layout

```text
triagebridge/
├── AGENTS.md                        # Front door, golden rules, fixed decisions, file map
├── CLAUDE.md                        # Single-line pointer to AGENTS.md
├── PRD.md                           # Scope, personas, constraints, acceptance bar
├── ARCHITECTURE.md                  # This file: data flow, scoring, boundaries
├── ENGINEERING_PLAYBOOK.md          # Loop, Ready/Done, stop signs, memory protocol
├── BACKLOG.md                       # Phased slices & 🔒 human checkpoints
├── PROGRESS.md                      # Living session diary & Decisions Log
├── docs/
│   ├── README.md                    # Paper trail index
│   ├── specs/                       # Detailed area specs (synced in same commit as code)
│   ├── adr/                         # Architecture Decision Records
│   ├── stories/                     # Big feature requirements
│   ├── plans/                       # Step-by-step feature plans
│   └── manual-tests/                # Human-only verification checklists
├── skills/
│   └── triagebridge-core/SKILL.md   # Agent Skill Open Standard package
├── .claude/skills/                  # Repo-local workflow helpers (run, review)
├── data/
│   ├── interactions_fallback.json   # Offline deterministic drug-drug & allergy ruleset
│   └── sample_kits/                 # Synthetic non-PHI demo kits
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Single-screen intake -> verify -> handoff workspace
│   │   └── api/
│   │       ├── triage/route.ts      # Multimodal extraction + verification endpoint
│   │       └── health/route.ts      # Readiness check
│   ├── lib/
│   │   ├── gemini.ts                # @google/genai client & strict responseSchema
│   │   ├── rxnav.ts                 # NIH RxNav lookup with 3000ms AbortController
│   │   ├── safetyGate.ts            # Confidence math, allergy check, sign-off lock
│   │   ├── fhirBuilder.ts           # HL7 FHIR R4 Bundle generator
│   │   └── schemas.ts               # Zod schemas & shared TypeScript types
│   └── components/
│       ├── IntakeDropzone.tsx
│       ├── VerificationBoard.tsx
│       ├── InteractionBanner.tsx
│       └── FhirQrHandoff.tsx
└── tests/
    ├── unit/
    └── fixtures/synthetic_30.json
```

## 4. Verification Tiers & Confidence Formula

Every extracted record receives a deterministic status in `src/lib/safetyGate.ts`:

$$\text{effective\_confidence} = \text{gemini\_confidence} - (0.20 \times \mathbb{I}_{\text{no\_rxcui\_match}}) - (0.25 \times \mathbb{I}_{\text{missing\_dosage}})$$

| Status | Trigger Condition | Gate Behavior |
| :--- | :--- | :--- |
| `VERIFIED` | `effective_confidence >= 0.75` AND no conflict AND valid RxCUI | Ready for handoff |
| `NEEDS_CONFIRM` | `effective_confidence < 0.75` OR missing dosage/frequency OR unrecognized drug | Locks QR/FHIR export until 1-tap human confirm/edit |
| `CONFLICT` | Contradiction across `>= 2` inputs | Locks QR/FHIR export until active truth selected |
| `CRITICAL_ALERT` | RxNav or fallback rule hits severe drug-drug or drug-allergy pair | Upgrades `triage_urgency` to `CRITICAL`; persists on Triage Card & FHIR `DetectedIssue` |

## 5. Fixed Technical Decisions & Boundaries
- `GEMINI_API_KEY` stays server-only in `.env.local`; never expose via `NEXT_PUBLIC_*`.
- Patient media/notes are wrapped as untrusted data (`<patient_notes>...</patient_notes>`) and never persisted to disk, DB, or `localStorage`.
- Server logging records only anonymized `request_id`, HTTP status, and latency (ms)—never medication names, allergies, or base64 media.
- Detailed schemas, API payloads, security controls, and test specifications live in [docs/specs/](./docs/README.md).
