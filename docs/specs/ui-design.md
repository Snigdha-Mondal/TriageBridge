# UI Design & Demo Workflow Specification (`docs/specs/ui-design.md`)

> Sync this file whenever `src/app/page.tsx` or `src/components/*` contracts change.

## 1. Core Workflow (Single-Screen, Non-Chat)
Never build a chat window. Use a crisp 3-stage single-screen emergency workspace:
1. **Intake (`IntakeDropzone.tsx`)**:
   - Drag/drop or mobile camera upload for up to 6 photos (auto-resized in `<canvas>` to `1600px` max edge).
   - Live browser voice memo recorder + audio file upload (max `60s`).
   - Free-text caregiver notes + preferred output language.
   - Prominent **1-Click "Load Sample Crisis Kit"** buttons (`Elderly Fall`, `Pediatric Fever`) for reliable offline/no-mic demos.
   - Clear non-diagnostic / zero-storage consent banner.
2. **Verification Board (`InteractionBanner.tsx` + `VerificationBoard.tsx`)**:
   - Full-width high-contrast red `CRITICAL_ALERT` banner at top when interactions or allergy matches fire.
   - Color-coded cards: Green (`VERIFIED`), Amber (`NEEDS_CONFIRM` with inline dosage/frequency/last-taken edit + 1-tap Confirm), Orange/Red (`CONFLICT` with `"Confirm Active Truth"` resolution).
   - Every item displays a clickable `Source: ...` button opening an evidence modal showing the cited image attachment or audio/note reference.
   - `"Clear Session"` button wipes all in-memory state immediately.
3. **Clinical Handoff (`FhirQrHandoff.tsx`)**:
   - **Locked** (`disabled` with clear counter of unresolved items) while `requires_signoff === true`.
   - Once unlocked: displays printable ER Triage Card (`window.print()`), copyable/downloadable HL7 FHIR R4 `Bundle` JSON viewer, and offline-scannable QR code (`qrcode` data URL).
