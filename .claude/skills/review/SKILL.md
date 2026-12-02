---
name: review
description: Self-review a completed TriageBridge slice before marking Done in BACKLOG.md and PROGRESS.md.
---

# Slice Review Skill

Check every changed file against these gates:
1. **Safety Separation:** Are drug interactions and confidence thresholds enforced deterministically in `src/lib/rxnav.ts` and `src/lib/safetyGate.ts`, never solely by Gemini?
2. **Zero-PHI & Secrets:** No `GEMINI_API_KEY` in client code (`NEXT_PUBLIC_*`), no disk/DB/`localStorage` storage of patient inputs, no medication/PHI fields in `console.log`.
3. **Schema Sync:** Do `src/lib/schemas.ts`, `src/lib/gemini.ts` (`responseSchema`), and `docs/specs/data-and-schemas.md` match 1:1?
4. **Tests & Build:** Did `npm test` and `npm run build` pass after the final edit without skipped or weakened assertions?
5. **Doc Sync:** Are `PROGRESS.md`, `BACKLOG.md`, and touched `docs/specs/*.md` updated with concrete observed evidence?
