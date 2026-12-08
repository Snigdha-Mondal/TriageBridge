"use client";

import React, { useState } from "react";
import type { TriagePacket, VerifiedMedication } from "@/lib/schemas";

interface VerificationBoardProps {
  packet: TriagePacket;
  onConfirmMedication: (
    medId: string,
    updates?: Partial<
      Pick<VerifiedMedication, "dosage" | "frequency" | "last_taken">
    >
  ) => void;
  onConfirmAllergy: (index: number) => void;
  onResolveConflict: (index: number) => void;
  onInspectSourceRef: (sourceRef: string) => void;
}

const STATUS_STYLES: Record<
  VerifiedMedication["status"],
  { card: string; badge: string; label: string }
> = {
  VERIFIED: {
    card: "border-ash bg-parchment",
    badge: "border-off-black/30 bg-mint text-off-black",
    label: "VERIFIED",
  },
  NEEDS_CONFIRM: {
    card: "border-off-black/40 bg-gold/35",
    badge: "border-off-black/30 bg-gold text-off-black",
    label: "NEEDS CONFIRM",
  },
  CONFLICT: {
    card: "border-crimson bg-coral/25",
    badge: "border-off-black/30 bg-coral text-off-black",
    label: "CONFLICT",
  },
  CRITICAL_ALERT: {
    card: "border-crimson bg-coral/30",
    badge: "border-crimson bg-crimson text-parchment",
    label: "CRITICAL ALERT",
  },
};

export function VerificationBoard({
  packet,
  onConfirmMedication,
  onConfirmAllergy,
  onResolveConflict,
  onInspectSourceRef,
}: VerificationBoardProps) {
  const [editingMedId, setEditingMedId] = useState<string | null>(null);
  const [draftDosage, setDraftDosage] = useState("");
  const [draftFrequency, setDraftFrequency] = useState("");
  const [draftLastTaken, setDraftLastTaken] = useState("");

  const unresolvedMeds = packet.medications.filter(
    (m) => m.status === "NEEDS_CONFIRM" || m.status === "CONFLICT"
  ).length;
  const unresolvedAllergies = packet.allergies.filter(
    (a) => a.status === "NEEDS_CONFIRM" || a.status === "CONFLICT"
  ).length;
  const unresolvedConflicts = packet.conflicts.filter(
    (c) => c.requires_human_confirmation
  ).length;
  const totalUnresolved =
    unresolvedMeds + unresolvedAllergies + unresolvedConflicts;

  function beginEdit(med: VerifiedMedication) {
    setEditingMedId(med.id);
    setDraftDosage(med.dosage);
    setDraftFrequency(med.frequency ?? "");
    setDraftLastTaken(med.last_taken);
  }

  function saveAndConfirm(medId: string) {
    onConfirmMedication(medId, {
      dosage: draftDosage.trim() || "Confirmed by caregiver",
      frequency: draftFrequency.trim() || "Confirmed by caregiver",
      last_taken: draftLastTaken.trim() || "Unknown — ask caregiver",
    });
    setEditingMedId(null);
  }

  return (
    <section
      id="verification"
      aria-label="Clinical Verification Board"
      className="space-y-8 rounded-[40px] border border-ash bg-parchment p-6 md:p-10"
    >
      {/* Header & Urgency */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ash pb-6">
        <div>
          <span className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
            [02] STEP TWO • HUMAN-IN-THE-LOOP SIGN-OFF • PACKET{" "}
            {packet.packet_id}
          </span>
          <h2 className="font-editorial mt-2 text-[32px] font-normal tracking-[-0.02em] text-off-black md:text-[40px]">
            Clinical Verification Board
          </h2>
          <p className="mt-2 text-[16px] leading-[1.35] tracking-[-0.025em] text-graphite">
            Confirm amber fields and resolve cross-source conflicts before
            unlocking HL7 FHIR R4 & QR export.
          </p>
        </div>
        <span
          className={`rounded-full px-5 py-2 text-[12px] font-medium uppercase tracking-[-0.033em] ${
            packet.triage_urgency === "CRITICAL"
              ? "bg-crimson text-parchment"
              : "bg-off-black text-parchment"
          }`}
        >
          URGENCY: {packet.triage_urgency}
        </span>
      </div>

      {/* Chief Complaint */}
      <div className="rounded-[32px] border border-ash bg-parchment p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
            CHIEF COMPLAINT
          </span>
          <button
            type="button"
            onClick={() => onInspectSourceRef(packet.chief_complaint.source_ref)}
            className="rounded-full border border-ash bg-parchment px-4 py-1 text-[12px] uppercase tracking-[-0.033em] text-off-black transition-colors hover:border-off-black"
          >
            Source: {packet.chief_complaint.source_ref} →
          </button>
        </div>
        <p className="font-editorial mt-3 text-[24px] font-normal tracking-[-0.02em] text-off-black">
          {packet.chief_complaint.summary}
        </p>
      </div>

      {/* Cross-Document Conflicts */}
      {packet.conflicts.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-[12px] uppercase tracking-[-0.033em] text-off-black">
            DOCUMENT & CAREGIVER CONFLICTS ({unresolvedConflicts} UNRESOLVED)
          </h3>
          {packet.conflicts.map((conflict, idx) => (
            <div
              key={`${conflict.field}-${idx}`}
              className={`rounded-[32px] border p-6 ${
                conflict.requires_human_confirmation
                  ? "border-crimson bg-coral/25"
                  : "border-ash bg-mint/35"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="max-w-2xl">
                  <h4 className="font-editorial text-[24px] font-normal tracking-[-0.02em] text-off-black">
                    {conflict.field}
                  </h4>
                  <p className="mt-2 text-[16px] leading-[1.35] tracking-[-0.025em] text-graphite">
                    {conflict.description}
                  </p>
                </div>
                {conflict.requires_human_confirmation ? (
                  <button
                    type="button"
                    onClick={() => onResolveConflict(idx)}
                    className="rounded-[100px] bg-off-black px-7 py-3.5 text-[14px] uppercase tracking-[-0.02em] text-parchment transition-opacity hover:opacity-90"
                  >
                    Confirm Active Truth
                  </button>
                ) : (
                  <span className="rounded-full border border-off-black/30 bg-mint px-4 py-1.5 text-[12px] uppercase tracking-[-0.033em] text-off-black">
                    RESOLVED
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Allergies */}
      <div className="space-y-4">
        <h3 className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
          ALLERGIES ({packet.allergies.length})
        </h3>
        {packet.allergies.length === 0 ? (
          <p className="text-[16px] text-graphite">
            No allergies reported in intake.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {packet.allergies.map((allergy, idx) => {
              const style = STATUS_STYLES[allergy.status];
              return (
                <div
                  key={`${allergy.substance}-${idx}`}
                  className={`rounded-[32px] border p-6 ${style.card}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-editorial text-[24px] font-normal tracking-[-0.02em] text-off-black">
                        {allergy.substance}
                      </p>
                      <p className="mt-1 text-[14px] text-graphite">
                        Reaction: {allergy.reaction}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-3.5 py-1 text-[12px] uppercase tracking-[-0.033em] ${style.badge}`}
                    >
                      {style.label}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ash/70 pt-4">
                    <button
                      type="button"
                      onClick={() => onInspectSourceRef(allergy.source_ref)}
                      className="text-[12px] uppercase tracking-[-0.033em] text-off-black underline underline-offset-4"
                    >
                      Source: {allergy.source_ref} →
                    </button>
                    {allergy.status === "NEEDS_CONFIRM" && (
                      <button
                        type="button"
                        onClick={() => onConfirmAllergy(idx)}
                        className="rounded-[100px] bg-off-black px-5 py-2 text-[12px] uppercase tracking-[-0.033em] text-parchment"
                      >
                        Confirm
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Medications */}
      <div className="space-y-4">
        <h3 className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
          RECONCILED MEDICATIONS ({packet.medications.length})
        </h3>
        <div className="space-y-4">
          {packet.medications.map((med) => {
            const style = STATUS_STYLES[med.status];
            const isEditing = editingMedId === med.id;
            const needsAction =
              med.status === "NEEDS_CONFIRM" || med.status === "CONFLICT";

            return (
              <div
                key={med.id}
                className={`rounded-[32px] border p-6 md:p-8 ${style.card}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="font-editorial text-[24px] font-normal tracking-[-0.02em] text-off-black">
                        {med.raw_name}
                      </span>
                      <span className="text-[14px] uppercase tracking-[-0.02em] text-graphite">
                        ({med.generic_name})
                      </span>
                      <span className="rounded-full border border-ash bg-parchment px-3.5 py-1 text-[12px] uppercase tracking-[-0.033em] text-off-black">
                        {med.rxcui ? `RXCUI ${med.rxcui}` : "RXCUI UNMATCHED"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[12px] uppercase tracking-[-0.033em] text-graphite">
                      CONF {(med.confidence * 100).toFixed(0)}%
                    </span>
                    <span
                      className={`rounded-full border px-3.5 py-1 text-[12px] uppercase tracking-[-0.033em] ${style.badge}`}
                    >
                      {style.label}
                    </span>
                  </div>
                </div>

                {!isEditing ? (
                  <div className="mt-5 grid gap-4 border-t border-ash/70 pt-5 text-[14px] text-off-black sm:grid-cols-3">
                    <div>
                      <span className="block text-[12px] uppercase tracking-[-0.033em] text-smoke">
                        DOSAGE
                      </span>
                      <span className="mt-1 block text-[16px]">
                        {med.dosage}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[12px] uppercase tracking-[-0.033em] text-smoke">
                        FREQUENCY
                      </span>
                      <span className="mt-1 block text-[16px]">
                        {med.frequency ?? "Missing — confirm"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[12px] uppercase tracking-[-0.033em] text-smoke">
                        LAST TAKEN
                      </span>
                      <span className="mt-1 block text-[16px]">
                        {med.last_taken}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 grid gap-4 rounded-[24px] border border-ash bg-parchment p-5 sm:grid-cols-3">
                    <label className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                      Dosage
                      <input
                        type="text"
                        value={draftDosage}
                        onChange={(e) => setDraftDosage(e.target.value)}
                        className="mt-1.5 w-full rounded-full border border-ash bg-parchment px-4 py-2 text-[14px] text-off-black focus:border-off-black focus:outline-none"
                      />
                    </label>
                    <label className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                      Frequency
                      <input
                        type="text"
                        value={draftFrequency}
                        onChange={(e) => setDraftFrequency(e.target.value)}
                        className="mt-1.5 w-full rounded-full border border-ash bg-parchment px-4 py-2 text-[14px] text-off-black focus:border-off-black focus:outline-none"
                      />
                    </label>
                    <label className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                      Last Taken
                      <input
                        type="text"
                        value={draftLastTaken}
                        onChange={(e) => setDraftLastTaken(e.target.value)}
                        className="mt-1.5 w-full rounded-full border border-ash bg-parchment px-4 py-2 text-[14px] text-off-black focus:border-off-black focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onInspectSourceRef(med.source_ref)}
                    className="rounded-full border border-ash bg-parchment px-4 py-1.5 text-[12px] uppercase tracking-[-0.033em] text-off-black transition-colors hover:border-off-black"
                  >
                    Source: {med.source_ref} →
                  </button>

                  <div className="flex items-center gap-3">
                    {!isEditing ? (
                      <button
                        type="button"
                        onClick={() => beginEdit(med)}
                        className="rounded-[100px] border border-off-black bg-transparent px-5 py-2 text-[12px] uppercase tracking-[-0.033em] text-off-black transition-colors hover:bg-off-black hover:text-parchment"
                      >
                        Edit
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => saveAndConfirm(med.id)}
                        className="rounded-[100px] bg-off-black px-6 py-2.5 text-[12px] uppercase tracking-[-0.033em] text-parchment"
                      >
                        Save & Confirm
                      </button>
                    )}

                    {needsAction && !isEditing && (
                      <button
                        type="button"
                        onClick={() => onConfirmMedication(med.id)}
                        className="rounded-[100px] bg-off-black px-6 py-2.5 text-[12px] uppercase tracking-[-0.033em] text-parchment"
                      >
                        Confirm
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Verification Summary */}
      <div
        className={`rounded-[24px] border px-6 py-4 text-[14px] leading-[1.35] ${
          packet.requires_signoff || totalUnresolved > 0
            ? "border-off-black/30 bg-gold/40 text-off-black"
            : "border-off-black/30 bg-mint/45 text-off-black"
        }`}
      >
        {packet.requires_signoff || totalUnresolved > 0 ? (
          <span>
            <span className="font-medium uppercase">Sign-off required:</span>{" "}
            {totalUnresolved} unresolved item{totalUnresolved === 1 ? "" : "s"}{" "}
            must be confirmed before ER Triage Card & QR export unlocks below.
          </span>
        ) : (
          <span>
            <span className="font-medium uppercase">Sign-off complete:</span>{" "}
            All extracted medications, allergies, and conflicts have been
            confirmed.
          </span>
        )}
      </div>
    </section>
  );
}
