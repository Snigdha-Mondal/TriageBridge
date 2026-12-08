# UI Design & Demo Workflow Specification (`docs/specs/ui-design.md`)

> Sync this file whenever `src/app/page.tsx` or `src/components/*` contracts change.

## 1. Visual Design System (Monad Editorial Reference + Tactile Controls)
- **Canvas & Surfaces:** Warm Parchment (`#f6f3f1`) page canvas (never pure `#ffffff`); Periwinkle Mist (`#cfdaf5`) elevated cards (Sample Kit launcher & QR card); Off-Black (`#242424`), Graphite (`#4e4d4d`), Smoke (`#797776`), and 1px hairline Ash (`#cecac8`) borders with zero card drop shadows.
- **Typography:** Editorial serif (`Newsreader` / `Untitled Serif`, weight locked at `400`, `-0.02em` tracking) for display and card headings; monospace (`JetBrains Mono` / `ABC Diatype Mono`, `400`/`500`) for all body text, navigation, buttons, and clinical tags.
- **Buttons (`TactileButton.tsx` + `@phosphor-icons/react`):** Every interactive button uses `TactileButton` (layered charcoal bevel face with top inner highlight, `#161616` outer rim, bottom lip shadow, active press compression, and `ArrowRightIcon`).
- **Verification Tier Mapping:** `VERIFIED` -> Mint (`#a7fccd`), `NEEDS_CONFIRM` -> Gold (`#ecda98`), `CONFLICT` -> Coral (`#ff9473`), `CRITICAL_ALERT` -> Crimson (`#f37a0a`) / Coral alert wash.

## 2. Core Workflow (Single-Screen, Non-Chat)
Never build a chat window. Use a crisp editorial single-screen emergency workspace (`max-w-[1432px]`):
1. **Nav & Typographic Hero (`src/app/page.tsx`)**:
   - Monospace nav (`Pipeline`, `Intake`, `Verification`, `FAQ`, `Clear Session`, `Start Intake`).
   - Centered weight-400 serif hero (`TriageBridge` / `Messy reality, verified for emergency triage.`) over a diffused Coral -> Sky Blue -> Mint atmospheric wash with quick actions (`Load Elderly Fall Demo`, `Open Intake Workspace`).
2. **Architecture Diagram (`PipelineDiagram.tsx`)**:
   - Placed immediately after the hero without an outer card border: pill-node pipeline diagram (`#cecac8` curved connections + Mint center hub glow).
3. **Intake (`IntakeDropzone.tsx`)**:
   - Periwinkle Mist elevated 1-click **Sample Crisis Kit** launcher (`1-Click Offline Sample Crisis Kits`).
   - Drag/drop or mobile camera upload for up to 6 photos (auto-resized in `<canvas>` to `1600px` max edge), voice memo recorder/upload (`<= 60s`), caregiver notes, preferred output language, and non-diagnostic consent notice.
4. **Verification Board (`InteractionBanner.tsx` + `VerificationBoard.tsx`)**:
   - Full-width Crimson/Coral `CRITICAL_ALERT` banner at top when interactions or allergy matches fire.
   - Color-coded cards with inline dosage/frequency/last-taken edit + 1-tap `Confirm`, conflict `"Confirm Active Truth"` resolution, and clickable `Source: ...` modal viewer.
5. **Clinical Handoff (`FhirQrHandoff.tsx`)**:
   - **Locked** (`Export Locked`) while `requires_signoff === true`.
   - Once unlocked: displays printable ER Triage Card (`window.print()` — all intake, verification, pipeline, and FAQ sections carry `print:hidden` so only the Triage Card and QR Code print/export as PDF) and a direct **Download QR (.png)** / **Save QR PNG** button encoding human-readable clinical text (`buildReadableQrSummary`).
6. **FAQ & Footer (`FaqAccordion.tsx`, `src/app/page.tsx`)**:
   - `Frequently Asked Questions` bottom-bordered rows (no trailing line after the last row) and minimal footer (`NOT AN FDA-CLEARED MEDICAL DEVICE`).
