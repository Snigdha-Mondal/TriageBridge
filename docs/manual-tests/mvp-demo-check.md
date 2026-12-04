# Manual MVP & Demo Verification Checklist

**Do NOT re-test (already proven by automation):**
- Zod input guardrails (0-byte audio, >60s audio, >6 images, missing `source_ref`)
- `safetyGate.ts` confidence downgrade (`< 0.75` -> `NEEDS_CONFIRM`), `Penicillin -> Amoxicillin` cross-reaction, and `CRITICAL` escalation
- `rxnav.ts` `3000ms` `AbortController` fallback to `data/interactions_fallback.json`
- HL7 FHIR R4 `Bundle` structure (`Patient`, `Condition`, `AllergyIntolerance`, `MedicationStatement`, `DetectedIssue`) and 30-fixture benchmark invariants

## Human-Only Checks
1. **Browser Interactive Walkthrough (`http://localhost:3000`):**
   - Click **Load Crisis Kit: Elderly Fall** -> confirm 3 thumbnails appear, red `CRITICAL INTERACTION ALERT` (`Warfarin + Ibuprofen`) renders, and Section 3 shows **Export Locked**.
   - Click `Source: img_1 (pill bottle label)` -> confirm image modal opens clearly -> click **Close**.
   - Click **Confirm Active Truth** on Metoprolol conflict and **Confirm** on Advil -> confirm Section 3 unlocks (`VERIFIED & UNLOCKED`) and renders the QR code.
   - Click **Inspect HL7 FHIR R4 Bundle JSON** and **Copy HL7 FHIR R4** -> verify valid JSON copies cleanly.
2. **Physical QR Scan:** Scan the displayed QR code with a phone camera or QR reader and confirm it decodes the minified JSON triage summary cleanly offline.
3. **Mobile Camera & Microphone (Optional Hardware Check):** Capture a non-PHI synthetic pill bottle photo and record a 5-second test voice memo, then click **Analyze & Verify Intake** and confirm `< 8s` completion.
4. **Print Layout & Clear Session:** Click **Print Triage Card** to verify clean print preview, then click **Clear Session** and confirm DevTools `localStorage` remains empty of PHI.
