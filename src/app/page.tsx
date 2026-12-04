"use client";

import React, { useState } from "react";
import {
  IntakeDropzone,
  type ClientAudioInput,
  type ClientImageInput,
} from "@/components/IntakeDropzone";
import { InteractionBanner } from "@/components/InteractionBanner";
import { VerificationBoard } from "@/components/VerificationBoard";
import { FhirQrHandoff } from "@/components/FhirQrHandoff";
import type { LoadedSampleKit, SampleKitId } from "@/lib/sampleKits";
import type { TriagePacket, VerifiedMedication } from "@/lib/schemas";

function recomputeSignoff(packet: TriagePacket): TriagePacket {
  const requiresSignoff =
    packet.allergies.some(
      (a) => a.status === "NEEDS_CONFIRM" || a.status === "CONFLICT"
    ) ||
    packet.medications.some(
      (m) => m.status === "NEEDS_CONFIRM" || m.status === "CONFLICT"
    ) ||
    packet.conflicts.some((c) => c.requires_human_confirmation);

  return {
    ...packet,
    requires_signoff: requiresSignoff,
  };
}

function isMedicationInCriticalAlert(
  med: VerifiedMedication,
  packet: TriagePacket
): boolean {
  const genericLower = med.generic_name.toLowerCase();
  return packet.interaction_alerts.some(
    (alert) =>
      alert.severity === "CRITICAL" &&
      alert.pair.some((p) => p.toLowerCase() === genericLower)
  );
}

export default function HomePage() {
  const [images, setImages] = useState<ClientImageInput[]>([]);
  const [audio, setAudio] = useState<ClientAudioInput | null>(null);
  const [textNotes, setTextNotes] = useState("");
  const [language, setLanguage] = useState("en");
  const [packet, setPacket] = useState<TriagePacket | null>(null);
  const [activeKitTitle, setActiveKitTitle] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isLoadingKit, setIsLoadingKit] = useState<SampleKitId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inspectedSource, setInspectedSource] = useState<{
    sourceRef: string;
    image?: ClientImageInput;
  } | null>(null);

  function handleClearSession() {
    setImages([]);
    setAudio(null);
    setTextNotes("");
    setLanguage("en");
    setPacket(null);
    setActiveKitTitle(null);
    setErrorMessage(null);
    setInspectedSource(null);
  }

  async function handleLoadSampleKit(kitId: SampleKitId) {
    setIsLoadingKit(kitId);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/sample-kits?kit=${kitId}`);
      if (!res.ok) {
        throw new Error("Could not load sample crisis kit");
      }
      const kit = (await res.json()) as LoadedSampleKit;
      setImages(kit.request.images);
      setAudio(kit.request.audio);
      setTextNotes(kit.request.text_notes);
      setLanguage(kit.request.preferred_output_language);
      setActiveKitTitle(kit.title);
      setPacket(kit.offline_packet);
      setInspectedSource(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load sample kit"
      );
    } finally {
      setIsLoadingKit(null);
    }
  }

  async function handleSubmitLive() {
    setIsAnalyzing(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timestamp_iso: new Date().toISOString(),
          images,
          audio: audio ?? undefined,
          text_notes: textNotes.trim() || undefined,
          preferred_output_language: language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Triage analysis failed");
      }
      setPacket(data as TriagePacket);
      setInspectedSource(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to analyze intake"
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleConfirmMedication(
    medId: string,
    updates?: Partial<
      Pick<VerifiedMedication, "dosage" | "frequency" | "last_taken">
    >
  ) {
    if (!packet) return;
    const nextMedications = packet.medications.map((med) => {
      if (med.id !== medId) return med;
      const nextStatus: VerifiedMedication["status"] =
        isMedicationInCriticalAlert(med, packet) ? "CRITICAL_ALERT" : "VERIFIED";
      return {
        ...med,
        ...updates,
        status: nextStatus,
        confidence: Math.max(med.confidence, 0.9),
      };
    });

    setPacket(
      recomputeSignoff({
        ...packet,
        medications: nextMedications,
      })
    );
  }

  function handleConfirmAllergy(index: number) {
    if (!packet) return;
    const nextAllergies = packet.allergies.map((allergy, idx) =>
      idx === index
        ? {
            ...allergy,
            status: "VERIFIED" as const,
            confidence: Math.max(allergy.confidence, 0.9),
          }
        : allergy
    );
    setPacket(
      recomputeSignoff({
        ...packet,
        allergies: nextAllergies,
      })
    );
  }

  function handleResolveConflict(index: number) {
    if (!packet) return;
    const targetConflict = packet.conflicts[index];
    const nextConflicts = packet.conflicts.map((conflict, idx) =>
      idx === index
        ? { ...conflict, requires_human_confirmation: false }
        : conflict
    );

    const conflictText =
      `${targetConflict?.field ?? ""} ${targetConflict?.description ?? ""}`.toLowerCase();

    const nextMedications = packet.medications.map((med) => {
      if (med.status !== "CONFLICT") return med;
      const matchesConflict =
        conflictText.includes(med.generic_name.toLowerCase()) ||
        conflictText.includes(med.raw_name.toLowerCase());
      if (!matchesConflict) return med;
      const nextStatus: VerifiedMedication["status"] =
        isMedicationInCriticalAlert(med, packet)
          ? "CRITICAL_ALERT"
          : "VERIFIED";
      return { ...med, status: nextStatus };
    });

    setPacket(
      recomputeSignoff({
        ...packet,
        conflicts: nextConflicts,
        medications: nextMedications,
      })
    );
  }

  function handleInspectSourceRef(sourceRef: string) {
    const match = sourceRef.match(/img_(\d+)/i);
    const matchedImage = match
      ? images.find((img) => img.id.toLowerCase() === `img_${match[1]}`)
      : undefined;
    setInspectedSource({ sourceRef, image: matchedImage });
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              TriageBridge
            </h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
              Ephemeral Zero-PHI
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Multimodal Emergency Intake, Deterministic RxNav Safety Gate & HL7
            FHIR Handoff
          </p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <p>Gemini 3.5 Flash-Lite + Deterministic Clinical Gate</p>
          <p>No database • No localStorage PHI</p>
        </div>
      </header>

      {/* Stage 1: Intake */}
      <IntakeDropzone
        images={images}
        audio={audio}
        textNotes={textNotes}
        language={language}
        isAnalyzing={isAnalyzing}
        isLoadingKit={isLoadingKit}
        activeKitTitle={activeKitTitle}
        errorMessage={errorMessage}
        onImagesChange={setImages}
        onAudioChange={setAudio}
        onTextNotesChange={setTextNotes}
        onLanguageChange={setLanguage}
        onLoadSampleKit={(kitId) => void handleLoadSampleKit(kitId)}
        onSubmitLive={() => void handleSubmitLive()}
        onClearSession={handleClearSession}
      />

      {/* Stage 2 & 3: Interaction Alerts + Verification Board + FHIR/QR Handoff */}
      {packet && (
        <div className="space-y-5">
          <InteractionBanner alerts={packet.interaction_alerts} />
          <VerificationBoard
            packet={packet}
            onConfirmMedication={handleConfirmMedication}
            onConfirmAllergy={handleConfirmAllergy}
            onResolveConflict={handleResolveConflict}
            onInspectSourceRef={handleInspectSourceRef}
          />
          <FhirQrHandoff packet={packet} />
        </div>
      )}

      {/* Source Citation Evidence Viewer */}
      {inspectedSource && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Source Evidence Viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-xl rounded-xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Source Evidence: {inspectedSource.sourceRef}
              </h3>
              <button
                type="button"
                onClick={() => setInspectedSource(null)}
                className="rounded px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="mt-4">
              {inspectedSource.image ? (
                <div className="space-y-2">
                  <img
                    src={inspectedSource.image.base64_data}
                    alt={inspectedSource.image.label}
                    className="max-h-[420px] w-full rounded-lg border border-slate-200 object-contain"
                  />
                  <p className="text-xs text-slate-500">
                    Matched attachment: {inspectedSource.image.id} (
                    {inspectedSource.image.label})
                  </p>
                </div>
              ) : (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  Cited from caregiver notes or voice memo (
                  {inspectedSource.sourceRef}).
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
