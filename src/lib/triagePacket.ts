import { randomUUID } from "node:crypto";
import {
  TriagePacketSchema,
  type GeminiExtraction,
  type TriagePacket,
} from "./schemas";

const CONFIDENCE_THRESHOLD = 0.75;

/**
 * Phase 1 provisional packet builder before Phase 2 adds NIH RxNav & safetyGate.ts.
 */
export function buildInitialTriagePacket(
  extraction: GeminiExtraction
): TriagePacket {
  const allergies = extraction.allergies.map((allergy) => ({
    substance: allergy.substance,
    reaction: allergy.reaction || "Not specified",
    status:
      allergy.confidence >= CONFIDENCE_THRESHOLD
        ? ("VERIFIED" as const)
        : ("NEEDS_CONFIRM" as const),
    confidence: allergy.confidence,
    source_ref: allergy.source_ref,
  }));

  const medications = extraction.medications.map((med, idx) => {
    const frequency = med.frequency?.trim() ? med.frequency.trim() : null;
    const lastTaken = med.last_taken?.trim()
      ? med.last_taken.trim()
      : "Unknown — ask caregiver";
    const needsConfirm = med.confidence < CONFIDENCE_THRESHOLD || !frequency;

    return {
      id: `med_${idx + 1}`,
      raw_name: med.raw_name,
      generic_name: med.generic_name,
      rxcui: null,
      dosage: med.dosage,
      frequency,
      last_taken: lastTaken,
      status: needsConfirm
        ? ("NEEDS_CONFIRM" as const)
        : ("VERIFIED" as const),
      confidence: med.confidence,
      source_ref: med.source_ref,
    };
  });

  const requiresSignoff =
    allergies.some((a) => a.status !== "VERIFIED") ||
    medications.some((m) => m.status !== "VERIFIED") ||
    extraction.conflicts.some((c) => c.requires_human_confirmation);

  const packet: TriagePacket = {
    packet_id: `tb_${randomUUID().slice(0, 8)}`,
    triage_urgency: extraction.triage_urgency,
    chief_complaint: extraction.chief_complaint,
    allergies,
    medications,
    interaction_alerts: [],
    conflicts: extraction.conflicts,
    requires_signoff: requiresSignoff,
  };

  return TriagePacketSchema.parse(packet);
}
