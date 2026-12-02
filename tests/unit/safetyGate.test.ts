import { describe, expect, it } from "vitest";
import {
  computeEffectiveConfidence,
  runSafetyGate,
} from "@/lib/safetyGate";
import type { GeminiExtraction } from "@/lib/schemas";
import type { FetchLike } from "@/lib/rxnav";

const offlineMockFetch: FetchLike = async () => {
  throw new Error("Simulated offline environment");
};

describe("safetyGate deterministic clinical checks", () => {
  it("computes effective confidence penalties deterministically", () => {
    expect(
      computeEffectiveConfidence({
        rawConfidence: 0.9,
        hasRxCui: true,
        hasDosage: true,
      })
    ).toBe(0.9);

    expect(
      computeEffectiveConfidence({
        rawConfidence: 0.88,
        hasRxCui: false,
        hasDosage: true,
      })
    ).toBe(0.68);

    expect(
      computeEffectiveConfidence({
        rawConfidence: 0.9,
        hasRxCui: true,
        hasDosage: false,
      })
    ).toBe(0.65);
  });

  it("downgrades low-confidence extraction (< 0.75) to NEEDS_CONFIRM and requires signoff", async () => {
    const extraction: GeminiExtraction = {
      triage_urgency: "MODERATE",
      chief_complaint: {
        summary: "Mild headache",
        source_ref: "patient_notes",
        confidence: 0.91,
      },
      allergies: [],
      medications: [
        {
          raw_name: "Advil",
          generic_name: "Ibuprofen",
          dosage: "200 mg",
          frequency: "As needed",
          confidence: 0.62,
          source_ref: "img_1 (blurry label)",
        },
      ],
      conflicts: [],
    };

    const { packet } = await runSafetyGate(extraction, {
      fetchFn: offlineMockFetch,
    });
    expect(packet.medications[0].status).toBe("NEEDS_CONFIRM");
    expect(packet.requires_signoff).toBe(true);
  });

  it("detects Penicillin -> Amoxicillin allergy cross-reaction and escalates urgency to CRITICAL", async () => {
    const extraction: GeminiExtraction = {
      triage_urgency: "LOW",
      chief_complaint: {
        summary: "Sore throat and rash",
        source_ref: "audio (0:01-0:06)",
        confidence: 0.95,
      },
      allergies: [
        {
          substance: "Penicillin",
          reaction: "Anaphylaxis",
          confidence: 0.96,
          source_ref: "img_1 (discharge header)",
        },
      ],
      medications: [
        {
          raw_name: "Amoxil 500mg",
          generic_name: "Amoxicillin",
          dosage: "500 mg",
          frequency: "Three times daily",
          last_taken: "2026-12-02T09:00:00",
          confidence: 0.94,
          source_ref: "img_2 (pill bottle)",
        },
      ],
      conflicts: [],
    };

    const { packet } = await runSafetyGate(extraction, {
      fetchFn: offlineMockFetch,
    });
    expect(packet.triage_urgency).toBe("CRITICAL");
    expect(packet.medications[0].status).toBe("CRITICAL_ALERT");
    expect(packet.interaction_alerts).toHaveLength(1);
    expect(packet.interaction_alerts[0].verification_source).toBe(
      "ALLERGY_CROSSCHECK_DETERMINISTIC"
    );
  });

  it("flags conflicting medication as CONFLICT and locks signoff", async () => {
    const extraction: GeminiExtraction = {
      triage_urgency: "HIGH",
      chief_complaint: {
        summary: "Dizziness",
        source_ref: "audio (0:01-0:04)",
        confidence: 0.92,
      },
      allergies: [],
      medications: [
        {
          raw_name: "Lopressor 50mg",
          generic_name: "Metoprolol",
          dosage: "50 mg",
          frequency: "Once daily",
          confidence: 0.9,
          source_ref: "img_1 (discharge summary)",
        },
      ],
      conflicts: [
        {
          field: "Metoprolol dosage",
          description: "Discharge summary lists 50 mg; sticky note says stopped Tuesday.",
          requires_human_confirmation: true,
        },
      ],
    };

    const { packet } = await runSafetyGate(extraction, {
      fetchFn: offlineMockFetch,
    });
    expect(packet.medications[0].status).toBe("CONFLICT");
    expect(packet.requires_signoff).toBe(true);
  });
});
