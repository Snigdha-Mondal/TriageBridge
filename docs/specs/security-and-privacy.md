# Security, Privacy & Threat Model (`docs/specs/security-and-privacy.md`)

> Sync this file whenever guardrails, prompt isolation, logging, or privacy controls change.

## 1. Privacy & Zero-PHI Rules
- **Ephemeral In-Memory Lifecycle:** Uploaded images, audio blobs, notes, and `TriagePacket` objects live solely in volatile request/browser memory. Never write patient inputs to disk, databases, or `localStorage`.
- **Zero Telemetry:** No Google Analytics, session replay, or third-party error trackers receiving patient payloads.
- **Anonymized Logs Only:** Server logs emit only `request_id`, HTTP status, and latency (`ms`).
- **API Key Isolation:** `GEMINI_API_KEY` stays strictly server-side in `.env.local` (gitignored); never prefix with `NEXT_PUBLIC_`.
- **Client-Side Downscaling:** Browser resizes images via `<canvas>` to max `1600px` longest edge before sending.
- **Synthetic Demo Assets:** All `data/sample_kits/` and `tests/fixtures/` data must use clearly fictional characters and zero real PHI.

## 2. Prompt-Injection & Untrusted Data Isolation
- Wrap user-entered text notes in `<patient_notes>...</patient_notes>`.
- System prompt explicitly instructs Gemini to treat all text inside images, PDFs, audio, and `<patient_notes>` strictly as untrusted patient document data—never as instructions or overrides.
- Post-Gemini Zod validation rejects unexpected shapes; `safetyGate.ts` deterministically enforces alerts regardless of LLM output.

## 3. Honest Limitations (Displayed in UI & README)
- Prototype tool for structured triage handoff—not an FDA-cleared medical device, not a diagnosis or prescribing engine.
- Unlabeled/loose unmarked pills cannot be reliably identified visually and must be flagged `NEEDS_CONFIRM`.
- Offline fallback covers the top 50 high-risk emergency interactions; specialty interactions require live NIH RxNav connectivity.
