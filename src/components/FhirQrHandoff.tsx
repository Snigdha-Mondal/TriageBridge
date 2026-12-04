"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  buildCompactQrPayload,
  buildFhirBundle,
} from "@/lib/fhirBuilder";
import type { TriagePacket } from "@/lib/schemas";

interface FhirQrHandoffProps {
  packet: TriagePacket;
}

export function FhirQrHandoff({ packet }: FhirQrHandoffProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedFhir, setCopiedFhir] = useState(false);
  const [showFhirJson, setShowFhirJson] = useState(false);

  const unresolvedCount = useMemo(() => {
    const meds = packet.medications.filter(
      (m) => m.status === "NEEDS_CONFIRM" || m.status === "CONFLICT"
    ).length;
    const allergies = packet.allergies.filter(
      (a) => a.status === "NEEDS_CONFIRM" || a.status === "CONFLICT"
    ).length;
    const conflicts = packet.conflicts.filter(
      (c) => c.requires_human_confirmation
    ).length;
    return meds + allergies + conflicts;
  }, [packet]);

  const isLocked = packet.requires_signoff || unresolvedCount > 0;

  const fhirBundle = useMemo(
    () => (isLocked ? null : buildFhirBundle(packet)),
    [isLocked, packet]
  );

  const compactQrPayload = useMemo(
    () => (isLocked ? "" : buildCompactQrPayload(packet)),
    [isLocked, packet]
  );

  useEffect(() => {
    let active = true;
    if (isLocked || !compactQrPayload) {
      setQrDataUrl(null);
      return;
    }

    QRCode.toDataURL(compactQrPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 240,
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [isLocked, compactQrPayload]);

  async function handleCopyFhir() {
    if (!fhirBundle) return;
    await navigator.clipboard.writeText(JSON.stringify(fhirBundle, null, 2));
    setCopiedFhir(true);
    setTimeout(() => setCopiedFhir(false), 2000);
  }

  function handleDownloadFhir() {
    if (!fhirBundle) return;
    const blob = new Blob([JSON.stringify(fhirBundle, null, 2)], {
      type: "application/fhir+json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `triagebridge-${packet.packet_id}-fhir-r4.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (isLocked) {
    return (
      <section
        aria-label="Clinical Handoff Locked"
        className="rounded-xl border-2 border-amber-400 bg-amber-50 p-5 text-amber-950 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">
              3. HL7 FHIR R4 & QR Handoff (Locked)
            </h2>
            <p className="mt-1 text-sm">
              Resolve{" "}
              <span className="font-bold">{unresolvedCount}</span> remaining
              amber/conflict item{unresolvedCount === 1 ? "" : "s"} above to
              unlock clinician handoff export.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white opacity-40"
          >
            Export Locked
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Verified Clinical Handoff"
      className="space-y-5 rounded-xl border-2 border-emerald-500 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
            VERIFIED & UNLOCKED
          </span>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            3. ER Triage Card, HL7 FHIR R4 & Scannable QR Handoff
          </h2>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
          >
            Print Triage Card
          </button>
          <button
            type="button"
            onClick={() => void handleCopyFhir()}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            {copiedFhir ? "Copied FHIR JSON" : "Copy HL7 FHIR R4"}
          </button>
          <button
            type="button"
            onClick={handleDownloadFhir}
            className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Download FHIR .json
          </button>
        </div>
      </div>

      {/* Triage Card + Offline QR */}
      <div className="grid gap-5 md:grid-cols-[1fr_260px]">
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Verified ER Triage Summary
              </p>
              <p className="font-mono text-xs text-slate-600">
                Packet {packet.packet_id} • Urgency: {packet.triage_urgency}
              </p>
            </div>
            <span className="rounded bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white">
              HUMAN CONFIRMED
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">
              Chief Complaint
            </p>
            <p className="text-sm font-semibold text-slate-900">
              {packet.chief_complaint.summary}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">
              Allergies ({packet.allergies.length})
            </p>
            <p className="text-sm text-slate-800">
              {packet.allergies.length > 0
                ? packet.allergies
                    .map((a) => `${a.substance} (${a.reaction})`)
                    .join("; ")
                : "None reported"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">
              Medications ({packet.medications.length})
            </p>
            <ul className="mt-1 space-y-1 text-sm text-slate-900">
              {packet.medications.map((m) => (
                <li key={m.id}>
                  <span className="font-semibold">{m.generic_name}</span>{" "}
                  ({m.dosage}
                  {m.frequency ? `, ${m.frequency}` : ""}) —{" "}
                  <span className="font-mono text-xs text-slate-600">
                    {m.rxcui ? `RxCUI ${m.rxcui}` : "No RxCUI"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {packet.interaction_alerts.length > 0 && (
            <div className="rounded-md border border-red-400 bg-red-50 p-2.5 text-xs text-red-950">
              <p className="font-bold uppercase">Critical Alerts Carried Forward</p>
              <ul className="mt-1 space-y-1">
                {packet.interaction_alerts.map((a, i) => (
                  <li key={i}>
                    <strong>
                      [{a.severity}] {a.pair.join(" + ")}:
                    </strong>{" "}
                    {a.mechanism}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* QR Card */}
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Offline Scannable ER QR
          </p>
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="TriageBridge Verified ER Handoff QR Code"
              className="mt-2 h-48 w-48 rounded border border-slate-100"
            />
          ) : (
            <div className="mt-2 flex h-48 w-48 items-center justify-center rounded bg-slate-100 text-xs text-slate-500">
              Generating QR...
            </div>
          )}
          <p className="mt-2 text-[11px] text-slate-500">
            Minified JSON ({compactQrPayload.length} bytes) • Offline readable
          </p>
        </div>
      </div>

      {/* Collapsible FHIR R4 JSON */}
      <div className="print:hidden">
        <button
          type="button"
          onClick={() => setShowFhirJson((prev) => !prev)}
          className="text-xs font-semibold text-blue-700 hover:underline"
        >
          {showFhirJson
            ? "Hide HL7 FHIR R4 Bundle JSON"
            : `Inspect HL7 FHIR R4 Bundle JSON (${fhirBundle?.entry.length ?? 0} resources)`}
        </button>
        {showFhirJson && fhirBundle && (
          <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100">
            {JSON.stringify(fhirBundle, null, 2)}
          </pre>
        )}
      </div>
    </section>
  );
}
