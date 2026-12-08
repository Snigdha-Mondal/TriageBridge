"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { buildReadableQrSummary } from "@/lib/fhirBuilder";
import type { TriagePacket } from "@/lib/schemas";

interface FhirQrHandoffProps {
  packet: TriagePacket;
}

export function FhirQrHandoff({ packet }: FhirQrHandoffProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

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

  const readableQrPayload = useMemo(
    () => (isLocked ? "" : buildReadableQrSummary(packet)),
    [isLocked, packet]
  );

  useEffect(() => {
    let active = true;
    if (isLocked || !readableQrPayload) {
      setQrDataUrl(null);
      return;
    }

    QRCode.toDataURL(readableQrPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
      color: {
        dark: "#242424",
        light: "#f6f3f1",
      },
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
  }, [isLocked, readableQrPayload]);

  function handleDownloadQrPng() {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `triagebridge-${packet.packet_id}-qr.png`;
    a.click();
  }

  if (isLocked) {
    return (
      <section
        aria-label="Clinical Handoff Locked"
        className="rounded-[40px] border border-ash bg-gold/30 p-6 text-off-black md:p-10 print:hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
              [03] STEP THREE • CLINICAL HANDOFF GATE
            </span>
            <h2 className="font-editorial mt-2 text-[32px] font-normal tracking-[-0.02em] text-off-black">
              ER Triage Card & QR Handoff (Locked)
            </h2>
            <p className="mt-2 text-[16px] leading-[1.35] tracking-[-0.025em] text-graphite">
              Resolve {unresolvedCount} remaining amber/conflict item
              {unresolvedCount === 1 ? "" : "s"} above to unlock clinician
              handoff export.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-[100px] bg-periwinkle-mist px-8 py-4 text-[14px] uppercase tracking-[-0.02em] text-graphite"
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
      className="space-y-8 rounded-[40px] border border-off-black bg-parchment p-6 md:p-10 print:space-y-4 print:rounded-none print:border-0 print:bg-white print:p-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ash pb-6 print:pb-3">
        <div>
          <span className="inline-block rounded-full border border-off-black/30 bg-mint px-4 py-1 text-[12px] uppercase tracking-[-0.033em] text-off-black">
            VERIFIED & UNLOCKED
          </span>
          <h2 className="font-editorial mt-3 text-[32px] font-normal tracking-[-0.02em] text-off-black md:text-[40px] print:mt-2 print:text-[28px]">
            ER Triage Card & Scannable QR Handoff
          </h2>
        </div>

        <div className="flex flex-wrap gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-[100px] bg-off-black px-7 py-3.5 text-[14px] uppercase tracking-[-0.02em] text-parchment transition-opacity hover:opacity-90"
          >
            Download Triage Card PDF
          </button>
          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={handleDownloadQrPng}
            className="rounded-[100px] border border-off-black bg-transparent px-6 py-3.5 text-[14px] uppercase tracking-[-0.02em] text-off-black transition-colors hover:bg-off-black hover:text-parchment disabled:opacity-40"
          >
            Download QR (.png)
          </button>
        </div>
      </div>

      {/* Triage Card + Offline QR */}
      <div className="grid gap-6 lg:grid-cols-[1fr_300px] print:grid-cols-[1fr_240px] print:gap-4">
        <div className="space-y-4 rounded-[32px] border border-ash bg-parchment p-6 md:p-8 print:rounded-[20px] print:bg-white print:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ash pb-4 print:pb-3">
            <div>
              <p className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                VERIFIED ER TRIAGE PACKET
              </p>
              <p className="mt-1 text-[14px] text-graphite">
                Packet {packet.packet_id} • Urgency: {packet.triage_urgency}
              </p>
            </div>
            <span className="rounded-full bg-off-black px-4 py-1 text-[12px] uppercase tracking-[-0.033em] text-parchment">
              HUMAN CONFIRMED
            </span>
          </div>

          <div>
            <p className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
              CHIEF COMPLAINT
            </p>
            <p className="font-editorial mt-1 text-[22px] font-normal tracking-[-0.02em] text-off-black print:text-[18px]">
              {packet.chief_complaint.summary}
            </p>
          </div>

          <div>
            <p className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
              ALLERGIES ({packet.allergies.length})
            </p>
            <p className="mt-1 text-[16px] text-off-black print:text-[14px]">
              {packet.allergies.length > 0
                ? packet.allergies
                    .map((a) => `${a.substance} (${a.reaction})`)
                    .join("; ")
                : "None reported"}
            </p>
          </div>

          <div>
            <p className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
              MEDICATIONS ({packet.medications.length})
            </p>
            <ul className="mt-2 space-y-2 text-[16px] text-off-black print:text-[13px]">
              {packet.medications.map((m) => (
                <li key={m.id}>
                  <span className="font-medium">{m.generic_name}</span> (
                  {m.dosage}
                  {m.frequency ? `, ${m.frequency}` : ""} — Last:{" "}
                  {m.last_taken}) —{" "}
                  <span className="text-[14px] text-graphite print:text-[12px]">
                    {m.rxcui ? `RxCUI ${m.rxcui}` : "No RxCUI"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {packet.interaction_alerts.length > 0 && (
            <div className="rounded-[24px] border border-crimson bg-coral/25 p-4 text-[14px] text-off-black print:p-3 print:text-[12px]">
              <p className="text-[12px] font-medium uppercase tracking-[-0.033em]">
                CRITICAL ALERTS CARRIED FORWARD
              </p>
              <ul className="mt-2 space-y-1.5">
                {packet.interaction_alerts.map((a, i) => (
                  <li key={i}>
                    <span className="font-medium">
                      [{a.severity}] {a.pair.join(" + ")}:
                    </span>{" "}
                    {a.mechanism}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Elevated Periwinkle QR Card */}
        <div className="flex flex-col items-center justify-center rounded-[40px] bg-periwinkle-mist p-6 text-center print:rounded-[20px] print:border print:border-ash print:bg-parchment print:p-4">
          <p className="text-[12px] uppercase tracking-[-0.033em] text-off-black">
            OFFLINE SCANNABLE ER QR
          </p>
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="TriageBridge Verified ER Handoff QR Code"
              className="mt-4 h-52 w-52 rounded-[20px] border border-ash bg-parchment p-2 print:h-44 print:w-44"
            />
          ) : (
            <div className="mt-4 flex h-52 w-52 items-center justify-center rounded-[20px] border border-ash bg-parchment text-[12px] uppercase text-smoke">
              Generating QR...
            </div>
          )}
          <p className="mt-3 text-[12px] uppercase tracking-[-0.033em] text-graphite">
            READABLE CLINICAL SUMMARY • {readableQrPayload.length} CHARS
          </p>
          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={handleDownloadQrPng}
            className="mt-4 rounded-[100px] border border-off-black bg-parchment px-5 py-2 text-[12px] uppercase tracking-[-0.033em] text-off-black transition-colors hover:bg-off-black hover:text-parchment disabled:opacity-40 print:hidden"
          >
            Save QR PNG
          </button>
        </div>
      </div>
    </section>
  );
}
