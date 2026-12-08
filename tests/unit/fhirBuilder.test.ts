import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import {
  buildCompactQrPayload,
  buildFhirBundle,
  buildReadableQrSummary,
} from "@/lib/fhirBuilder";
import type { TriagePacket } from "@/lib/schemas";

function assertNoUndefinedFields(obj: unknown, path = "root"): void {
  if (obj === undefined) {
    throw new Error(`Found undefined at ${path}`);
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => assertNoUndefinedFields(item, `${path}[${idx}]`));
  } else if (obj !== null && typeof obj === "object") {
    for (const [key, val] of Object.entries(obj)) {
      assertNoUndefinedFields(val, `${path}.${key}`);
    }
  }
}

const SAMPLE_VERIFIED_PACKET: TriagePacket = {
  packet_id: "tb_fhir_001",
  triage_urgency: "CRITICAL",
  chief_complaint: {
    summary: "Acute dizziness and near-syncope onset ~6:00 PM",
    source_ref: "patient_notes",
    confidence: 0.94,
  },
  allergies: [
    {
      substance: "Penicillin",
      reaction: "Hives",
      status: "VERIFIED",
      confidence: 0.96,
      source_ref: "img_3 (header)",
    },
  ],
  medications: [
    {
      id: "med_1",
      raw_name: "Coumadin 5mg",
      generic_name: "Warfarin",
      rxcui: "11289",
      dosage: "5 mg",
      frequency: "Once daily at bedtime",
      last_taken: "Last night",
      status: "CRITICAL_ALERT",
      confidence: 0.95,
      source_ref: "img_1 (pill bottle)",
    },
    {
      id: "med_2",
      raw_name: "Advil",
      generic_name: "Ibuprofen",
      rxcui: "5640",
      dosage: "400 mg",
      frequency: "As needed",
      last_taken: "5:00 PM",
      status: "CRITICAL_ALERT",
      confidence: 0.9,
      source_ref: "img_2 (label)",
    },
  ],
  interaction_alerts: [
    {
      severity: "CRITICAL",
      pair: ["Warfarin", "Ibuprofen"],
      mechanism: "NSAIDs significantly increase GI bleeding risk with Warfarin.",
      verification_source: "LOCAL_FALLBACK_DETERMINISTIC",
    },
  ],
  conflicts: [],
  requires_signoff: false,
};

describe("HL7 FHIR R4 Bundle & QR builder", () => {
  it("builds a valid HL7 FHIR R4 Bundle with all required resource types and zero undefined fields", () => {
    const bundle = buildFhirBundle(
      SAMPLE_VERIFIED_PACKET,
      "2026-12-04T21:30:00.000Z"
    );

    assertNoUndefinedFields(bundle);
    expect(bundle.resourceType).toBe("Bundle");
    expect(bundle.type).toBe("collection");

    const resourceTypes = bundle.entry.map((e) => e.resource.resourceType);
    expect(resourceTypes).toContain("Patient");
    expect(resourceTypes).toContain("Condition");
    expect(resourceTypes).toContain("AllergyIntolerance");
    expect(resourceTypes).toContain("MedicationStatement");
    expect(resourceTypes).toContain("DetectedIssue");

    const medEntries = bundle.entry.filter(
      (e) => e.resource.resourceType === "MedicationStatement"
    );
    expect(medEntries).toHaveLength(2);
  });

  it("produces compact QR payload that encodes and decodes cleanly", async () => {
    const qrJson = buildCompactQrPayload(SAMPLE_VERIFIED_PACKET);
    const decoded = JSON.parse(qrJson);
    expect(decoded.id).toBe("tb_fhir_001");
    expect(decoded.urgency).toBe("CRITICAL");
    expect(decoded.meds).toHaveLength(2);
    expect(decoded.alerts).toHaveLength(1);

    const svg = await QRCode.toString(qrJson, { type: "svg" });
    expect(svg).toContain("<svg");
  });

  it("builds human-readable ER triage summary text for QR codes without raw JSON", async () => {
    const text = buildReadableQrSummary(SAMPLE_VERIFIED_PACKET);
    expect(text).toContain("TRIAGEBRIDGE ER PACKET (tb_fhir_001)");
    expect(text).toContain("URGENCY: CRITICAL");
    expect(text).toContain("ALLERGIES:\n- Penicillin (Hives)");
    expect(text).toContain("[CRITICAL] Warfarin + Ibuprofen:");
    expect(text).toContain("Warfarin | 5 mg | Once daily at bedtime | Last: Last night | RxCUI:11289");
    expect(text).not.toContain("{");
    expect(text).not.toContain("}");

    const qrSvg = await QRCode.toString(text, { type: "svg" });
    expect(qrSvg).toContain("<svg");
  });
});
