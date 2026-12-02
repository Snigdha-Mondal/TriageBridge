# ADR-0001: Two-Stage Gemini Extraction + Deterministic Clinical Safety Gate

- **Date:** 2026-12-02
- **Status:** Accepted (Locked Fixed Decision)

## Context
Emergency triage intake involves chaotic, multimodal, multilingual inputs (skewed pill bottles, handwritten notes, panicked voice memos) that must be converted into structured HL7 FHIR R4 clinical payloads. Relying purely on an LLM to judge drug-drug interactions risks fatal hallucinations, while relying purely on classical OCR fails on messy real-world inputs. Storing patient media/records creates unnecessary PHI security liability.

## Decision
1. **Two-stage pipeline:** Use `gemini-3.5-flash-lite` with strict `responseSchema` solely for multimodal perception, translation, contradiction detection, and `source_ref` citation; route all extracted drugs and allergies through deterministic TypeScript (`rxnav.ts`, `safetyGate.ts`, `fhirBuilder.ts`).
2. **Offline resilience:** Timeout NIH RxNav calls at `3000ms` and fall back deterministically to `data/interactions_fallback.json`.
3. **Human-in-the-loop lock:** Any item with `effective_confidence < 0.75` or unresolved document conflict blocks QR/FHIR handoff until 1-tap human confirmation.
4. **Zero-PHI ephemeral design:** Process everything in memory; no database, no `localStorage` PHI, and no logging of patient payloads.

## Consequences
- **Positive:** High recall on messy inputs, 100% deterministic interaction safety on extracted drugs, zero PHI storage liability, reliable offline demo fallback.
- **Trade-offs:** Offline interaction coverage is bounded to the curated top 50 emergency pairs in `interactions_fallback.json` when RxNav is unreachable; loose unmarked pills cannot be safely auto-verified.
