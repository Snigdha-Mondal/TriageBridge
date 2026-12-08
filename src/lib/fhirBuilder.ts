import type { TriagePacket } from "./schemas";

export interface FhirBundle {
  resourceType: "Bundle";
  id: string;
  type: "collection";
  timestamp: string;
  entry: Array<{
    fullUrl: string;
    resource: Record<string, unknown>;
  }>;
}

export interface QrSummaryPayload {
  v: 1;
  id: string;
  urgency: TriagePacket["triage_urgency"];
  cc: string;
  allergies: string[];
  meds: Array<{
    name: string;
    rxcui: string | null;
    dose: string;
    freq: string | null;
    last: string;
  }>;
  alerts: Array<{
    sev: string;
    pair: [string, string];
  }>;
}

function mapSeverityToFhirCode(
  severity: TriagePacket["interaction_alerts"][number]["severity"]
): "high" | "moderate" | "low" {
  if (severity === "CRITICAL" || severity === "HIGH") return "high";
  return "moderate";
}

function mapMedicationStatus(
  status: TriagePacket["medications"][number]["status"]
): "active" | "unknown" {
  return status === "CONFLICT" ? "unknown" : "active";
}

/**
 * Deterministically builds a valid HL7 FHIR R4 Bundle (`collection`) from a TriagePacket.
 * Never fabricates missing identifiers or clinical fields; emits zero undefined required values.
 */
export function buildFhirBundle(
  packet: TriagePacket,
  timestampIso = new Date().toISOString()
): FhirBundle {
  const patientId = `patient-${packet.packet_id}`;
  const patientRef = `urn:uuid:${patientId}`;

  const entries: FhirBundle["entry"] = [
    {
      fullUrl: patientRef,
      resource: {
        resourceType: "Patient",
        id: patientId,
        active: true,
        identifier: [
          {
            system: "urn:triagebridge:ephemeral-packet",
            value: packet.packet_id,
          },
        ],
        name: [
          {
            use: "anonymous",
            text: "Ephemeral Emergency Intake Patient",
          },
        ],
      },
    },
    {
      fullUrl: `urn:uuid:condition-${packet.packet_id}`,
      resource: {
        resourceType: "Condition",
        id: `condition-${packet.packet_id}`,
        clinicalStatus: {
          coding: [
            {
              system:
                "http://terminology.hl7.org/CodeSystem/condition-clinical",
              code: "active",
            },
          ],
        },
        category: [
          {
            coding: [
              {
                system:
                  "http://terminology.hl7.org/CodeSystem/condition-category",
                code: "encounter-diagnosis",
                display: "Chief Complaint",
              },
            ],
          },
        ],
        code: {
          text: packet.chief_complaint.summary,
        },
        subject: {
          reference: patientRef,
        },
        note: [
          {
            text: `Source: ${packet.chief_complaint.source_ref} (confidence ${packet.chief_complaint.confidence.toFixed(2)})`,
          },
        ],
      },
    },
  ];

  packet.allergies.forEach((allergy, idx) => {
    const id = `allergy-${packet.packet_id}-${idx + 1}`;
    entries.push({
      fullUrl: `urn:uuid:${id}`,
      resource: {
        resourceType: "AllergyIntolerance",
        id,
        clinicalStatus: {
          coding: [
            {
              system:
                "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical",
              code: "active",
            },
          ],
        },
        verificationStatus: {
          coding: [
            {
              system:
                "http://terminology.hl7.org/CodeSystem/allergyintolerance-verification",
              code:
                allergy.status === "VERIFIED" ? "confirmed" : "unconfirmed",
            },
          ],
        },
        code: {
          text: allergy.substance,
        },
        patient: {
          reference: patientRef,
        },
        reaction: [
          {
            manifestation: [
              {
                text: allergy.reaction || "Not specified",
              },
            ],
          },
        ],
        note: [
          {
            text: `Source: ${allergy.source_ref}`,
          },
        ],
      },
    });
  });

  packet.medications.forEach((med) => {
    const id = `medstmt-${packet.packet_id}-${med.id}`;
    const coding = med.rxcui
      ? [
          {
            system: "http://www.nlm.nih.gov/research/umls/rxnorm",
            code: med.rxcui,
            display: med.generic_name,
          },
        ]
      : undefined;

    entries.push({
      fullUrl: `urn:uuid:${id}`,
      resource: {
        resourceType: "MedicationStatement",
        id,
        status: mapMedicationStatus(med.status),
        medicationCodeableConcept: {
          ...(coding ? { coding } : {}),
          text: `${med.raw_name} (${med.generic_name})`,
        },
        subject: {
          reference: patientRef,
        },
        dosage: [
          {
            text: `${med.dosage}${med.frequency ? ` — ${med.frequency}` : ""} (Last taken: ${med.last_taken})`,
          },
        ],
        note: [
          {
            text: `Source: ${med.source_ref} | Gate status: ${med.status}`,
          },
        ],
      },
    });
  });

  packet.interaction_alerts.forEach((alert, idx) => {
    const id = `issue-${packet.packet_id}-${idx + 1}`;
    entries.push({
      fullUrl: `urn:uuid:${id}`,
      resource: {
        resourceType: "DetectedIssue",
        id,
        status: "final",
        severity: mapSeverityToFhirCode(alert.severity),
        code: {
          text: `${alert.severity} Interaction: ${alert.pair[0]} + ${alert.pair[1]}`,
        },
        patient: {
          reference: patientRef,
        },
        detail: alert.mechanism,
        reference: alert.verification_source,
      },
    });
  });

  return {
    resourceType: "Bundle",
    id: `bundle-${packet.packet_id}`,
    type: "collection",
    timestamp: timestampIso,
    entry: entries,
  };
}

/**
 * Compact minified JSON payload for offline QR scanning at ER triage desks.
 */
export function buildCompactQrPayload(packet: TriagePacket): string {
  const payload: QrSummaryPayload = {
    v: 1,
    id: packet.packet_id,
    urgency: packet.triage_urgency,
    cc: packet.chief_complaint.summary.slice(0, 140),
    allergies: packet.allergies.map((a) => a.substance),
    meds: packet.medications.map((m) => ({
      name: m.generic_name,
      rxcui: m.rxcui,
      dose: m.dosage,
      freq: m.frequency,
      last: m.last_taken,
    })),
    alerts: packet.interaction_alerts.map((a) => ({
      sev: a.severity,
      pair: a.pair,
    })),
  };

  return JSON.stringify(payload);
}

/**
 * Formats a clean, offline-scannable human-readable ER Triage Card text for QR codes
 * so any standard smartphone camera displays a readable clinical handoff summary.
 */
export function buildReadableQrSummary(packet: TriagePacket): string {
  const lines: string[] = [
    `TRIAGEBRIDGE ER PACKET (${packet.packet_id})`,
    `URGENCY: ${packet.triage_urgency}`,
    `COMPLAINT: ${packet.chief_complaint.summary.slice(0, 160)}`,
    "",
  ];

  if (packet.allergies.length > 0) {
    lines.push("ALLERGIES:");
    for (const a of packet.allergies) {
      lines.push(`- ${a.substance} (${a.reaction || "Not specified"})`);
    }
  } else {
    lines.push("ALLERGIES: None reported");
  }

  if (packet.interaction_alerts.length > 0) {
    lines.push("");
    lines.push("CRITICAL ALERTS:");
    for (const alert of packet.interaction_alerts) {
      const mech =
        alert.mechanism.length > 110
          ? `${alert.mechanism.slice(0, 107)}...`
          : alert.mechanism;
      lines.push(`- [${alert.severity}] ${alert.pair.join(" + ")}: ${mech}`);
    }
  }

  lines.push("");
  lines.push("MEDICATIONS:");
  if (packet.medications.length === 0) {
    lines.push("- None listed");
  } else {
    for (const m of packet.medications) {
      const freq = m.frequency ?? "Unconfirmed frequency";
      const rxcui = m.rxcui ? `RxCUI:${m.rxcui}` : "No RxCUI";
      lines.push(
        `- ${m.generic_name} | ${m.dosage} | ${freq} | Last: ${m.last_taken} | ${rxcui}`
      );
    }
  }

  return lines.join("\n");
}
