# API Specification (`docs/specs/api.md`)

> Sync this file in the same commit whenever `src/app/api/*` changes.

## 1. `POST /api/triage`

### Input Guardrails
- Total request body size: `<= 15 MB` (reject `413` / `400` with clear JSON error).
- `images`: `0..6` items; allowed `mime_type`: `image/jpeg`, `image/png`, `image/webp`.
- `audio`: optional; allowed `mime_type`: `audio/wav`, `audio/mpeg`, `audio/mp3`, `audio/webm`; `duration_sec <= 60`; reject `0`-byte payloads with `400`.
- Require at least one input modality (`images.length > 0`, `audio`, or non-empty `text_notes`).

### Request JSON Contract
```json
{
  "request_id": "req_9f8a7b6c",
  "timestamp_iso": "2026-12-02T20:30:00+05:30",
  "images": [
    {
      "id": "img_1",
      "mime_type": "image/jpeg",
      "base64_data": "<base64_string>",
      "label": "pill_bottle_1.jpg"
    }
  ],
  "audio": {
    "mime_type": "audio/webm",
    "base64_data": "<base64_string>",
    "duration_sec": 14.2
  },
  "text_notes": "Patient feels dizzy since 6 PM",
  "preferred_output_language": "en"
}
```

### Response JSON Contract (`200 OK`)
Returns a Zod-validated `TriagePacket` containing:
- `packet_id`, `triage_urgency` (`LOW | MODERATE | HIGH | CRITICAL`)
- `chief_complaint`: `{ summary, source_ref, confidence }`
- `allergies[]`: `{ substance, reaction, status, confidence, source_ref }`
- `medications[]`: `{ id, raw_name, generic_name, rxcui, dosage, frequency, last_taken, status, confidence, source_ref }`
- `interaction_alerts[]`: `{ severity, pair, mechanism, verification_source }`
- `conflicts[]`: `{ field, description, requires_human_confirmation }`
- `requires_signoff`: boolean (`true` if any `NEEDS_CONFIRM` or unresolved `conflicts[]` exist)

### Latency & Logging Rules
- End-to-end target `< 8000ms` (`3000ms` hard timeout per external NIH RxNav call).
- Server logs record ONLY `{ request_id, status, latency_ms, fallback_used }` — never drug names, allergies, notes, or base64 media.

## 2. `GET /api/health`
- Returns `200 OK` with `{ status: "ok", gemini_configured: boolean, fallback_rules_loaded: boolean }` (never expose API key values).

## 3. `GET /api/sample-kits?kit=elderly_fall|pediatric_fever`
- Loads synthetic non-PHI assets from `data/sample_kits/` and runs deterministic offline `safetyGate.ts` (without external network calls).
- Returns `200 OK` with `{ id, title, description, request, offline_packet }` or `400 Bad Request` on unknown `kit` id.
