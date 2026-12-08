# AGENTS.md — TriageBridge Front Door

> **Read [ENGINEERING_PLAYBOOK.md](./ENGINEERING_PLAYBOOK.md) first** before planning, editing, or running any task.

## 1. What This Project Is

**TriageBridge** is a universal multimodal bridge for emergency medical handoff and medication reconciliation. It turns messy pill-bottle photos, crumpled discharge papers, handwritten notes, and panicked multilingual voice memos into a verified ER triage card, deterministic drug-interaction alerts, an HL7 FHIR R4 `Bundle`, and an offline-scannable QR code—with zero server-side PHI persistence.

- Product scope, personas, and acceptance bar: [PRD.md](./PRD.md)
- Technical shape, data flow, and schemas: [ARCHITECTURE.md](./ARCHITECTURE.md)

## 2. The 8 Golden Rules

1. **Small, verified slices.** Never leave the build broken. Work one backlog slice at a time.
2. **Evidence over assertion.** "Done" means you ran it, observed the output, and recorded what you saw.
3. **Respect the fixed decisions.** Changing any locked decision below requires explicit user approval.
4. **Separate perception from clinical safety.** Gemini extracts and cites; deterministic code (`rxnav.ts`, `safetyGate.ts`, `fhirBuilder.ts`) normalizes, checks interactions, gates sign-off, and formats FHIR. Never let an LLM be the sole authority on drug interactions.
5. **Never commit secrets or PHI, weaken safety gates, spend money, or add unapproved dependencies.** Keep processing 100% ephemeral; never fabricate unreadable dosages or RxCUIs.
6. **Stop and ask when unclear, blocked, or crossing a checkpoint (`🔒`).** Follow phase-by-phase autonomy: pause for sign-off at the end of each phase.
7. **Keep docs in sync with code.** Spec drift counts as a bug; update affected specs and `PROGRESS.md` in the same commit/slice.
8. **Verify without drowning in output.** Run tests quietly and inspect failure signals rather than dumping raw logs.

## 3. Fixed Decisions (Locked — Do Not Change Without Approval)

- **Runtime & Framework:** Node.js 20+, Next.js 15 (App Router), TypeScript, Tailwind CSS.
- **Validation & Schemas:** `zod` for runtime validation synchronized with TypeScript types and Gemini `responseSchema`.
- **Multimodal Extraction Model:** `@google/genai` using `gemini-3.5-flash-lite` with strict `responseSchema` structured JSON output and mandatory `source_ref` citations.
- **Clinical Verification & Offline Fallback:** NIH RxNav REST API with a hard `3000ms` `AbortController` timeout falling back deterministically to `data/interactions_fallback.json`.
- **Human-in-the-Loop Safety Gate:** `effective_confidence < 0.75` or any document conflict sets `NEEDS_CONFIRM` / `CONFLICT` and locks final QR/FHIR export until explicitly confirmed by a human.
- **Interoperability Format:** Standard HL7 FHIR R4 `Bundle` JSON + offline-scannable human-readable ER Triage summary QR code (no live Epic/Cerner EHR integration in MVP).
- **Privacy & Storage:** Ephemeral in-memory processing only. Zero database, zero `localStorage` PHI, zero third-party analytics/telemetry.
- **UI Pattern:** Single-screen intake -> verification board -> handoff card workflow (never a chat interface), with 1-click synthetic Sample Crisis Kits for offline/no-mic demos.
- **Autonomy Mode:** Phase-by-phase (build one backlog phase, verify its exit criteria, pause for user sign-off).

## 4. Where to Find Things

| Need | File / Directory |
| :--- | :--- |
| Operating manual, 9-step loop, stop signs | [ENGINEERING_PLAYBOOK.md](./ENGINEERING_PLAYBOOK.md) |
| Product scope, personas, constraints, metrics | [PRD.md](./PRD.md) |
| System architecture, pipeline, scoring logic | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| Phased tasks, dependencies, `🔒` checkpoints | [BACKLOG.md](./BACKLOG.md) |
| Session diary, decisions log, next-iteration notes | [PROGRESS.md](./PROGRESS.md) |
| API & request/response contracts | [docs/specs/api.md](./docs/specs/api.md) |
| Data schemas, RxNav fallback & FHIR mapping | [docs/specs/data-and-schemas.md](./docs/specs/data-and-schemas.md) |
| Security, privacy, prompt-injection & threat model | [docs/specs/security-and-privacy.md](./docs/specs/security-and-privacy.md) |
| Testing strategy, unit tests & 30-fixture eval | [docs/specs/testing-and-eval.md](./docs/specs/testing-and-eval.md) |
| UI states, color tiers & demo workflow | [docs/specs/ui-design.md](./docs/specs/ui-design.md) |
| Paper trail index (ADRs, stories, plans, manual tests) | [docs/README.md](./docs/README.md) |
| Core TriageBridge engineering skill | [skills/triagebridge-core/SKILL.md](./skills/triagebridge-core/SKILL.md) |
| Local helper skills (run, review) | [.claude/skills/](./.claude/skills/) |
