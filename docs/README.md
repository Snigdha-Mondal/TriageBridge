# docs/ — TriageBridge Paper Trail & Specifications

> Rule: Code and specs ship together. Any change to an API, schema, security boundary, test suite, or UI contract must update its spec in the same commit.

## Area Specifications (`docs/specs/`)
- [api.md](./specs/api.md) — `/api/triage` and `/api/health` request/response contracts & guardrails
- [data-and-schemas.md](./specs/data-and-schemas.md) — `TriagePacket`, Gemini `responseSchema`, RxNav fallback matrix, and HL7 FHIR R4 mapping
- [security-and-privacy.md](./specs/security-and-privacy.md) — Zero-PHI rules, prompt-injection isolation, secret handling, and threat model
- [testing-and-eval.md](./specs/testing-and-eval.md) — Unit tests, adversarial checks, and 30-fixture benchmark protocol
- [ui-design.md](./specs/ui-design.md) — Single-screen intake -> verification -> handoff workflow, color tiers, and sample kits

## Architecture Decision Records (`docs/adr/`)
- [0001-locked-architecture-and-safety-gate.md](./adr/0001-locked-architecture-and-safety-gate.md) — Two-stage Gemini + deterministic RxNav/safetyGate pipeline & ephemeral zero-PHI design

## Stories, Plans & Manual Tests
- [stories/](./stories/README.md) — Feature requirements for multi-slice work
- [plans/](./plans/README.md) — Slice-by-slice build plans (linked to `BACKLOG.md`)
- [manual-tests/](./manual-tests/README.md) — Human-only verification checklists (never duplicate automated checks)
