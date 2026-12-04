"use client";

import React, { useState } from "react";
import type { TriagePacket, VerifiedMedication } from "@/lib/schemas";

interface VerificationBoardProps {
  packet: TriagePacket;
  onConfirmMedication: (
    medId: string,
    updates?: Partial<Pick<VerifiedMedication, "dosage" | "frequency" | "last_taken">>
  ) => void;
  onConfirmAllergy: (index: number) => void;
  onResolveConflict: (index: number) => void;
  onInspectSourceRef: (sourceRef: string) => void;
}

const STATUS_STYLES: Record<
  VerifiedMedication["status"],
  { border: string; badge: string; label: string }
> = {
  VERIFIED: {
    border: "border-emerald-300 bg-emerald-50/40",
    badge: "bg-emerald-100 text-emerald-900",
    label: "VERIFIED",
  },
  NEEDS_CONFIRM: {
    border: "border-amber-400 bg-amber-50/70",
    badge: "bg-amber-200 text-amber-950",
    label: "NEEDS CONFIRM",
  },
  CONFLICT: {
    border: "border-orange-500 bg-orange-50/70",
    badge: "bg-orange-200 text-orange-950",
    label: "CONFLICT",
  },
  CRITICAL_ALERT: {
    border: "border-red-500 bg-red-50/60",
    badge: "bg-red-200 text-red-950",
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
      aria-label="Clinical Verification Board"
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      {/* Header & Urgency */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            2. Human-in-the-Loop Verification Board
          </h2>
          <p className="text-sm text-slate-600">
            Packet <span className="font-mono">{packet.packet_id}</span> •
            Confirm amber items or conflicts before unlocking clinical handoff.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
            packet.triage_urgency === "CRITICAL"
              ? "bg-red-700 text-white"
              : packet.triage_urgency === "HIGH"
                ? "bg-orange-600 text-white"
                : "bg-slate-800 text-white"
          }`}
        >
          Urgency: {packet.triage_urgency}
        </span>
      </div>

      {/* Chief Complaint */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Chief Complaint
          </span>
          <button
            type="button"
            onClick={() => onInspectSourceRef(packet.chief_complaint.source_ref)}
            className="rounded bg-white px-2 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50"
          >
            Source: {packet.chief_complaint.source_ref}
          </button>
        </div>
        <p className="mt-1 text-base font-medium text-slate-900">
          {packet.chief_complaint.summary}
        </p>
      </div>

      {/* Cross-Document Conflicts */}
      {packet.conflicts.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-orange-900">
            Document & Caregiver Conflicts ({unresolvedConflicts} unresolved)
          </h3>
          {packet.conflicts.map((conflict, idx) => (
            <div
              key={`${conflict.field}-${idx}`}
              className={`rounded-lg border-2 p-3.5 ${
                conflict.requires_human_confirmation
                  ? "border-orange-500 bg-orange-50"
                  : "border-emerald-300 bg-emerald-50/40"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-slate-900">
                    {conflict.field}
                  </span>
                  <p className="mt-1 text-sm text-slate-800">
                    {conflict.description}
                  </p>
                </div>
                {conflict.requires_human_confirmation ? (
                  <button
                    type="button"
                    onClick={() => onResolveConflict(idx)}
                    className="rounded-lg bg-orange-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-800"
                  >
                    Confirm Active Truth
                  </button>
                ) : (
                  <span className="rounded bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900">
                    RESOLVED
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Allergies */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Allergies ({packet.allergies.length})
        </h3>
        {packet.allergies.length === 0 ? (
          <p className="text-sm text-slate-500">No allergies reported in intake.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {packet.allergies.map((allergy, idx) => {
              const style = STATUS_STYLES[allergy.status];
              return (
                <div
                  key={`${allergy.substance}-${idx}`}
                  className={`rounded-lg border p-3 ${style.border}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {allergy.substance}
                      </p>
                      <p className="text-xs text-slate-700">
                        Reaction: {allergy.reaction}
                      </p>
                    </div>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${style.badge}`}>
                      {style.label}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectSourceRef(allergy.source_ref)}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Source: {allergy.source_ref}
                    </button>
                    {allergy.status === "NEEDS_CONFIRM" && (
                      <button
                        type="button"
                        onClick={() => onConfirmAllergy(idx)}
                        className="rounded bg-amber-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-800"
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
      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Reconciled Medications ({packet.medications.length})
        </h3>
        <div className="space-y-3">
          {packet.medications.map((med) => {
            const style = STATUS_STYLES[med.status];
            const isEditing = editingMedId === med.id;
            const needsAction =
              med.status === "NEEDS_CONFIRM" || med.status === "CONFLICT";

            return (
              <div
                key={med.id}
                className={`rounded-lg border p-4 ${style.border}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900">
                        {med.raw_name}
                      </span>
                      <span className="text-sm text-slate-600">
                        ({med.generic_name})
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-xs text-slate-700 ring-1 ring-slate-200">
                        {med.rxcui ? `RxCUI ${med.rxcui}` : "RxCUI Unmatched"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      Conf {(med.confidence * 100).toFixed(0)}%
                    </span>
                    <span className={`rounded px-2 py-0.5 text-xs font-bold ${style.badge}`}>
                      {style.label}
                    </span>
                  </div>
                </div>

                {!isEditing ? (
                  <div className="mt-2.5 grid gap-2 text-sm text-slate-800 sm:grid-cols-3">
                    <div>
                      <span className="text-xs font-medium text-slate-500">
                        Dosage:
                      </span>{" "}
                      <span className="font-semibold">{med.dosage}</span>
                    </div>
                    <div>
                      <span className="text-xs font-medium text-slate-500">
                        Frequency:
                      </span>{" "}
                      <span className="font-semibold">
                        {med.frequency ?? "Missing — confirm"}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-medium text-slate-500">
                        Last Taken:
                      </span>{" "}
                      <span>{med.last_taken}</span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2 rounded-md border border-slate-200 bg-white p-3 sm:grid-cols-3">
                    <label className="text-xs font-medium text-slate-700">
                      Dosage
                      <input
                        type="text"
                        value={draftDosage}
                        onChange={(e) => setDraftDosage(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Frequency
                      <input
                        type="text"
                        value={draftFrequency}
                        onChange={(e) => setDraftFrequency(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Last Taken
                      <input
                        type="text"
                        value={draftLastTaken}
                        onChange={(e) => setDraftLastTaken(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                    </label>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectSourceRef(med.source_ref)}
                    className="rounded bg-white px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50"
                  >
                    Source: {med.source_ref}
                  </button>

                  <div className="flex items-center gap-2">
                    {!isEditing ? (
                      <button
                        type="button"
                        onClick={() => beginEdit(med)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => saveAndConfirm(med.id)}
                        className="rounded bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        Save & Confirm
                      </button>
                    )}

                    {needsAction && !isEditing && (
                      <button
                        type="button"
                        onClick={() => onConfirmMedication(med.id)}
                        className="rounded bg-amber-700 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-800"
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
        className={`rounded-lg border px-4 py-3 text-xs ${
          packet.requires_signoff || totalUnresolved > 0
            ? "border-amber-300 bg-amber-50 text-amber-950"
            : "border-emerald-300 bg-emerald-50 text-emerald-950"
        }`}
      >
        {packet.requires_signoff || totalUnresolved > 0 ? (
          <span>
            <strong>Sign-off required:</strong> {totalUnresolved} unresolved item
            {totalUnresolved === 1 ? "" : "s"} must be confirmed before HL7 FHIR
            R4 & QR export unlocks below.
          </span>
        ) : (
          <span>
            <strong>Sign-off complete:</strong> All extracted medications,
            allergies, and conflicts have been confirmed.
          </span>
        )}
      </div>
    </section>
  );
}
