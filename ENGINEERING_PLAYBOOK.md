# ENGINEERING_PLAYBOOK.md — TriageBridge Operating Manual

> "You don't carry memory between sessions. The docs do."

## 1. Roles & Autonomy Mode
- **Product Owner (Human):** Owns priorities, approvals, `🔒` checkpoints, fixed-decision changes, and anything risky, costly, or visible to the outside world.
- **Engineering Manager (This Playbook):** Owns the process, checklists, standards, and stop signs.
- **Engineer (AI Agent):** Plans, builds, tests, reviews its own work, and updates docs/memory in every slice.
- **Autonomy Cadence:** **Phase-by-phase.** Complete one full phase in [BACKLOG.md](./BACKLOG.md), prove its exit goal works, pass all tests, sync docs, and **pause for Product Owner sign-off** before starting the next phase.

## 2. How Every Session Starts (Fixed Read Order)
1. Auto-load `CLAUDE.md` -> [AGENTS.md](./AGENTS.md)
2. Read [ENGINEERING_PLAYBOOK.md](./ENGINEERING_PLAYBOOK.md) (this file)
3. Read [PROGRESS.md](./PROGRESS.md) (where we left off, decisions, blockers, next-iteration note)
4. Open [BACKLOG.md](./BACKLOG.md) and select the next unblocked task in the active phase (stop at any `🔒`)
5. Read only the specs in `docs/specs/` (and `docs/stories/` or `docs/plans/` if applicable) that the task touches.

## 3. The 9-Step Loop (One Small Verified Slice per Loop)
1. **Orient:** Read Playbook, `PROGRESS.md`, and current phase of `BACKLOG.md`.
2. **Select:** Pick the next unblocked task in phase order.
3. **Plan:** Write a short plan: what changes, which files, and how it will be checked.
4. **Build:** Build the smallest slice that satisfies the outcome.
5. **Test:** Write and run unit/integration tests, then run the real endpoint/app and observe it working.
6. **Review:** Self-review for bugs, security/privacy rules, and standards using `.claude/skills/review/SKILL.md` and `skills/triagebridge-core/SKILL.md`.
7. **Record:** Update `PROGRESS.md`, Decisions Log (if any), `BACKLOG.md`, and affected `docs/specs/` files in the same commit.
8. **Commit:** Commit on a working branch with a clear message once clean and verified.
9. **Reflect:** Log any newly discovered tasks, risks, or decisions, then repeat or pause at the phase gate.

## 4. Source of Truth Hierarchy
When two sources disagree, the higher level wins:
1. **What the Product Owner says right now**
2. **[PRD.md](./PRD.md)** (product intent & scope)
3. **[ARCHITECTURE.md](./ARCHITECTURE.md)** & `docs/specs/` (tech shape & contracts)
4. **[ENGINEERING_PLAYBOOK.md](./ENGINEERING_PLAYBOOK.md)** (process & rules)
5. **[BACKLOG.md](./BACKLOG.md)** (concrete slices)
6. **Existing code and comments** (may be out of date)

Three rules:
- **Conflict between docs?** Do not quietly pick one—tell the Product Owner and propose a fix.
- **Missing detail in a doc?** Propose adding it rather than inventing an unwritten rule.
- **Already decided in Decisions Log / ADRs?** Do not re-argue settled calls.

## 5. Ready & Done Checklists

### Definition of Ready
- [ ] The outcome is clear and scoped to a single slice.
- [ ] All dependencies are completed (`[x]`).
- [ ] It fits in one session without crossing a `🔒` gate unapproved.
- [ ] Relevant specs and `skills/triagebridge-core/SKILL.md` have been read.

### Definition of Done
- [ ] Outcome meets the backlog slice goal.
- [ ] Automated tests pass (`npm test` / relevant suite) without weakening assertions.
- [ ] Feature was run for real and observed working (evidence recorded, not just "compiles").
- [ ] Self-reviewed for bugs, privacy (zero PHI persisted/logged), and security.
- [ ] Affected `docs/specs/` files, `BACKLOG.md`, and `PROGRESS.md` updated in the same commit.
- [ ] Build is green (`npm run build` / typecheck) and no secrets are staged.

## 6. Engineering & Verification Standards
- **Evidence beats "looks right":** Run the actual API route or UI flow and record concrete output (e.g., `"POST /api/triage returned 200 in 3.4s; Warfarin+Ibuprofen CRITICAL_ALERT triggered"`).
- **Get the signal, not the stream:** Run commands quietly and inspect errors/summaries rather than reading huge logs.
- **The two-try rule:** If clicking through UI verification fails twice, test the underlying API/module directly and fix at the source.
- **Fix the cause, don't hide it:** Never disable a linter, type check, or test assertion to force green.
- **Never fake it:** If real sample data or an API key is missing, mark `"deferred"` or ask—never fabricate test results or sample PHI.
- **Keep code & specs together:** Changing an API payload, schema, safety threshold, or UI contract without updating `docs/specs/` in the same commit counts as a bug.

## 7. Stop Signs

| 🟢 GO (Do It Yourself) | 🟡 PAUSE (Checkpoint — Ask First) | 🔴 NEVER Without Approval |
| :--- | :--- | :--- |
| Pick and build next unblocked slice | Adding/modifying `🔒` backlog tasks | Deleting data or git history |
| Write and run unit/API tests | Changing what data gets logged or stored | Spending real money / deploying externally |
| Follow existing patterns & specs | Anything security, privacy, or clinical-safety related | Committing secrets, `.env.local`, or real PHI |
| Small in-scope bug fixes | New outside APIs or paid services | Weakening tests or security gates to pass |
| Update `PROGRESS.md` & affected specs | Legal/medical disclaimer wording changes | Adding new npm dependencies (`package.json`) |
| Log low-level choices in `PROGRESS.md` | Anything ambiguous or conflicting in docs | Changing a Fixed Decision or expanding MVP scope |

### How to Ask Well & When Stuck
- Present the exact context, the blocker or decision needed, and **one recommended option** (never an open *"what should I do?"*).
- **Stuck rule:** If the same failure occurs twice or the same file is edited repeatedly without progress, stop immediately and summarize the blocker.

## 8. Memory Protocol
- **Every slice:** Add a dated entry to [PROGRESS.md](./PROGRESS.md) containing: what changed, exact verification evidence observed, and anything open (`🔴`).
- **Every choice:** Add a row to the Decisions Log in `PROGRESS.md`; promote major architectural choices to `docs/adr/NNNN-*.md`.
- **Bigger features:** Put requirements in `docs/stories/NN-*.md` and slice plans in `docs/plans/NN-*.md` linked to the backlog item, adding a `"Status after..."` note at the top when reality diverges.
- **Human testing:** List only what automation could not prove in `docs/manual-tests/`, starting with what *not* to re-test.

## 9. Anti-Patterns to Watch For
1. Letting Gemini decide drug-interaction severity without `safetyGate.ts` / `rxnav.ts`.
2. Building a multi-turn chat UI instead of a 1-screen intake -> verification -> handoff workflow.
3. Skipping `source_ref` citations or fabricating unreadable dosages.
4. Adding a database or `localStorage` persistence for patient records.
5. Polishing Phase 3/4 UI before Phase 1/2 backend extraction and deterministic tests pass.
