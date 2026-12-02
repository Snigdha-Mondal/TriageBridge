import { randomUUID } from "node:crypto";
import {
  getFallbackRuleset,
  normalizeDrugName,
  verifyMedicationsWithRxNav,
  type FetchLike,
} from "./rxnav";
import {
  TriagePacketSchema,
  type ConflictItem,
  type GeminiExtraction,
  type InteractionAlert,
  type TriagePacket,
  type TriageUrgency,
  type VerifiedAllergy,
  type VerifiedMedication,
} from "./schemas";

export const CONFIDENCE_THRESHOLD = 0.75;

const MISSING_DOSAGE_REGEX =
  /^(unknown|unclear|unspecified|not\s+specified|n\/a|none|-|\?)$/i;

export function isDosageMissing(dosage: string | null | undefined): boolean {
  const trimmed = (dosage ?? "").trim();
  if (!trimmed) return true;
  return MISSING_DOSAGE_REGEX.test(trimmed);
}

export function computeEffectiveConfidence(params: {
  rawConfidence: number;
  hasRxCui: boolean;
  hasDosage: boolean;
}): number {
  const penalty =
    (params.hasRxCui ? 0 : 0.2) + (params.hasDosage ? 0 : 0.25);
  const adjusted = params.rawConfidence - penalty;
  return Math.max(0, Math.min(1, Number(adjusted.toFixed(4))));
}

function medicationHasConflict(
  rawName: string,
  genericName: string,
  conflicts: ConflictItem[]
): boolean {
  const normRaw = normalizeDrugName(rawName);
  const normGen = normalizeDrugName(genericName);
  return conflicts.some((conflict) => {
    const haystack = `${conflict.field} ${conflict.description}`.toLowerCase();
    return (
      (normGen.length > 0 && haystack.includes(normGen)) ||
      (normRaw.length > 0 && haystack.includes(normRaw))
    );
  });
}

export function checkAllergyCrossReactions(
  allergies: Array<{ substance: string }>,
  medications: Array<{ raw_name: string; generic_name: string }>
): {
  alerts: InteractionAlert[];
  matchedMedIndices: Set<number>;
} {
  const ruleset = getFallbackRuleset();
  const alerts: InteractionAlert[] = [];
  const matchedMedIndices = new Set<number>();
  const seenPairs = new Set<string>();

  for (const allergy of allergies) {
    const normAllergy = allergy.substance.toLowerCase().trim();
    if (!normAllergy || normAllergy === "none" || normAllergy === "nkda") {
      continue;
    }

    const matchedClasses = ruleset.allergy_classes.filter((cls) =>
      normAllergy.includes(cls.allergy_keyword)
    );

    medications.forEach((med, index) => {
      const normGeneric = normalizeDrugName(med.generic_name);
      const normRaw = normalizeDrugName(med.raw_name);

      const directMatch =
        normGeneric.length > 0 &&
        (normAllergy.includes(normGeneric) || normGeneric.includes(normAllergy));

      const classMatch = matchedClasses.find((cls) =>
        cls.cross_reactive_drugs.some(
          (drug) => drug === normGeneric || drug === normRaw
        )
      );

      if (directMatch || classMatch) {
        matchedMedIndices.add(index);
        const key = `${normAllergy}::${normGeneric}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          alerts.push({
            severity: "CRITICAL",
            pair: [allergy.substance, med.generic_name],
            mechanism: classMatch
              ? `Reported allergy to ${allergy.substance} cross-reacts with ${med.generic_name} (${classMatch.class_name}).`
              : `Patient has a reported allergy to ${allergy.substance}, matching ${med.generic_name}.`,
            verification_source: "ALLERGY_CROSSCHECK_DETERMINISTIC",
          });
        }
      }
    });
  }

  return { alerts, matchedMedIndices };
}

export interface SafetyGateOptions {
  fetchFn?: FetchLike;
  timeoutMs?: number;
}

export interface SafetyGateResult {
  packet: TriagePacket;
  fallbackUsed: boolean;
}

export async function runSafetyGate(
  extraction: GeminiExtraction,
  options?: SafetyGateOptions
): Promise<SafetyGateResult> {
  const genericNames = extraction.medications.map((m) => m.generic_name);
  const rxnavResult = await verifyMedicationsWithRxNav(genericNames, {
    fetchFn: options?.fetchFn,
    timeoutMs: options?.timeoutMs,
  });

  const allergyCheck = checkAllergyCrossReactions(
    extraction.allergies,
    extraction.medications
  );

  const combinedAlerts: InteractionAlert[] = [
    ...allergyCheck.alerts,
    ...rxnavResult.alerts,
  ];

  const criticalPairDrugs = new Set<string>();
  for (const alert of combinedAlerts) {
    if (alert.severity === "CRITICAL") {
      criticalPairDrugs.add(normalizeDrugName(alert.pair[0]));
      criticalPairDrugs.add(normalizeDrugName(alert.pair[1]));
    }
  }

  const allergies: VerifiedAllergy[] = extraction.allergies.map((allergy) => ({
    substance: allergy.substance,
    reaction: allergy.reaction || "Not specified",
    status:
      allergy.confidence >= CONFIDENCE_THRESHOLD ? "VERIFIED" : "NEEDS_CONFIRM",
    confidence: allergy.confidence,
    source_ref: allergy.source_ref,
  }));

  const medications: VerifiedMedication[] = extraction.medications.map(
    (med, idx) => {
      const rxcui = rxnavResult.rxcuis[idx] ?? null;
      const missingDosage = isDosageMissing(med.dosage);
      const frequency = med.frequency?.trim() ? med.frequency.trim() : null;
      const lastTaken = med.last_taken?.trim()
        ? med.last_taken.trim()
        : "Unknown — ask caregiver";

      const effectiveConfidence = computeEffectiveConfidence({
        rawConfidence: med.confidence,
        hasRxCui: Boolean(rxcui),
        hasDosage: !missingDosage,
      });

      const hasConflict = medicationHasConflict(
        med.raw_name,
        med.generic_name,
        extraction.conflicts
      );
      const hasCriticalAlert =
        allergyCheck.matchedMedIndices.has(idx) ||
        criticalPairDrugs.has(normalizeDrugName(med.generic_name));

      let status: VerifiedMedication["status"];
      if (hasConflict) {
        status = "CONFLICT";
      } else if (
        effectiveConfidence < CONFIDENCE_THRESHOLD ||
        !rxcui ||
        !frequency ||
        missingDosage
      ) {
        status = "NEEDS_CONFIRM";
      } else if (hasCriticalAlert) {
        status = "CRITICAL_ALERT";
      } else {
        status = "VERIFIED";
      }

      return {
        id: `med_${idx + 1}`,
        raw_name: med.raw_name,
        generic_name: med.generic_name,
        rxcui,
        dosage: med.dosage,
        frequency,
        last_taken: lastTaken,
        status,
        confidence: effectiveConfidence,
        source_ref: med.source_ref,
      };
    }
  );

  const hasCriticalAlert = combinedAlerts.some(
    (alert) => alert.severity === "CRITICAL"
  );
  const triageUrgency: TriageUrgency = hasCriticalAlert
    ? "CRITICAL"
    : extraction.triage_urgency;

  const requiresSignoff =
    allergies.some(
      (a) => a.status === "NEEDS_CONFIRM" || a.status === "CONFLICT"
    ) ||
    medications.some(
      (m) => m.status === "NEEDS_CONFIRM" || m.status === "CONFLICT"
    ) ||
    extraction.conflicts.some((c) => c.requires_human_confirmation);

  const packet = TriagePacketSchema.parse({
    packet_id: `tb_${randomUUID().slice(0, 8)}`,
    triage_urgency: triageUrgency,
    chief_complaint: extraction.chief_complaint,
    allergies,
    medications,
    interaction_alerts: combinedAlerts,
    conflicts: extraction.conflicts,
    requires_signoff: requiresSignoff,
  });

  return {
    packet,
    fallbackUsed: rxnavResult.fallbackUsed,
  };
}
