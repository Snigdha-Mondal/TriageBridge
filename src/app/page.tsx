"use client";

import React, { useState } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import { FaqAccordion } from "@/components/FaqAccordion";
import { FhirQrHandoff } from "@/components/FhirQrHandoff";
import {
  IntakeDropzone,
  type ClientAudioInput,
  type ClientImageInput,
} from "@/components/IntakeDropzone";
import { InteractionBanner } from "@/components/InteractionBanner";
import { PipelineDiagram } from "@/components/PipelineDiagram";
import { TactileButton } from "@/components/TactileButton";
import { VerificationBoard } from "@/components/VerificationBoard";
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
        isMedicationInCriticalAlert(med, packet)
          ? "CRITICAL_ALERT"
          : "VERIFIED";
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
    <div className="min-h-screen bg-parchment text-off-black">
      {/* Navigation Bar */}
      <header className="mx-auto flex h-20 max-w-[1432px] items-center justify-between gap-6 px-6 md:px-10 print:hidden">
        <a href="#" className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-3 w-3 rounded-full bg-off-black"
          />
          <span className="font-mono text-[18px] font-medium uppercase tracking-[-0.022em] text-off-black">
            triagebridge
          </span>
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-8 md:flex"
        >
          <a
            href="#pipeline"
            className="text-[14px] uppercase tracking-[-0.02em] text-off-black hover:text-graphite"
          >
            Pipeline
          </a>
          <a
            href="#intake"
            className="text-[14px] uppercase tracking-[-0.02em] text-off-black hover:text-graphite"
          >
            Intake
          </a>
          <a
            href="#verification"
            className="text-[14px] uppercase tracking-[-0.02em] text-off-black hover:text-graphite"
          >
            Verification
          </a>
          <a
            href="#faq"
            className="text-[14px] uppercase tracking-[-0.02em] text-off-black hover:text-graphite"
          >
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <TactileButton size="sm" onClick={handleClearSession}>
            <span>Clear Session</span>
          </TactileButton>
          <TactileButton size="sm" href="#intake" className="hidden sm:inline-flex">
            <span>Start Intake</span>
            <ArrowRightIcon aria-hidden="true" size={14} weight="bold" />
          </TactileButton>
        </div>
      </header>

      <main className="mx-auto max-w-[1432px] space-y-16 px-6 pb-24 md:px-10 print:max-w-none print:space-y-0 print:px-0 print:pb-0">
        {/* Typographic Editorial Hero with Atmospheric Gradient Wash */}
        <section
          aria-label="Hero"
          className="relative overflow-hidden py-12 text-center md:py-20 print:hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50 blur-[72px]"
            style={{
              background:
                "linear-gradient(120deg, rgba(255,148,115,0.75) 0%, rgba(160,181,235,0.8) 52%, rgba(167,252,205,0.7) 100%)",
            }}
          />

          <div className="relative z-10 mx-auto max-w-4xl">
            <h1 className="font-editorial text-[64px] font-normal leading-[1.1] tracking-[-0.02em] text-off-black sm:text-[88px] lg:text-[112px]">
              TriageBridge
            </h1>

            <p className="mx-auto mt-6 max-w-3xl text-[22px] leading-[1.35] tracking-[-0.02em] text-graphite md:text-[26px]">
              Messy reality, verified for emergency triage.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <TactileButton
                size="md"
                onClick={() => void handleLoadSampleKit("elderly_fall")}
              >
                <span>Load Elderly Fall Demo</span>
                <ArrowRightIcon aria-hidden="true" size={14} weight="bold" />
              </TactileButton>
              <TactileButton size="md" href="#intake">
                <span>Open Intake Workspace</span>
                <ArrowRightIcon aria-hidden="true" size={14} weight="bold" />
              </TactileButton>
            </div>
          </div>
        </section>

        {/* Signature Pipeline Diagram (just after Hero) */}
        <div className="print:hidden">
          <PipelineDiagram isActive={Boolean(packet)} />
        </div>

        {/* Stage 1: Intake */}
        <div className="print:hidden">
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
        </div>

        {/* Stage 2 & 3: Interaction Alerts + Verification Board + ER Card/QR Handoff */}
        {packet && (
          <div className="space-y-8 print:space-y-0">
            <div className="print:hidden">
              <InteractionBanner alerts={packet.interaction_alerts} />
            </div>
            <div className="print:hidden">
              <VerificationBoard
                packet={packet}
                onConfirmMedication={handleConfirmMedication}
                onConfirmAllergy={handleConfirmAllergy}
                onResolveConflict={handleResolveConflict}
                onInspectSourceRef={handleInspectSourceRef}
              />
            </div>
            <FhirQrHandoff packet={packet} />
          </div>
        )}

        {/* Editorial FAQ Accordion + Footer */}
        <div className="print:hidden">
          <FaqAccordion />
          <footer className="border-t border-ash pt-6 text-[12px] uppercase tracking-[-0.033em] text-smoke">
            <span>NOT AN FDA-CLEARED MEDICAL DEVICE</span>
          </footer>
        </div>
      </main>

      {/* Source Citation Evidence Viewer Modal */}
      {inspectedSource && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Source Evidence Viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-off-black/60 p-4"
        >
          <div className="w-full max-w-xl rounded-[40px] border border-ash bg-parchment p-8">
            <div className="flex items-center justify-between border-b border-ash pb-4">
              <h3 className="font-editorial text-[24px] font-normal tracking-[-0.02em] text-off-black">
                Source Evidence: {inspectedSource.sourceRef}
              </h3>
              <TactileButton
                size="sm"
                onClick={() => setInspectedSource(null)}
              >
                <span>Close</span>
              </TactileButton>
            </div>
            <div className="mt-6">
              {inspectedSource.image ? (
                <div className="space-y-3">
                  <img
                    src={inspectedSource.image.base64_data}
                    alt={inspectedSource.image.label}
                    className="max-h-[420px] w-full rounded-[24px] border border-ash bg-parchment object-contain"
                  />
                  <p className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                    Matched attachment: {inspectedSource.image.id} (
                    {inspectedSource.image.label})
                  </p>
                </div>
              ) : (
                <p className="rounded-[24px] border border-ash bg-parchment p-5 text-[14px] text-graphite">
                  Cited from caregiver notes or voice memo (
                  {inspectedSource.sourceRef}).
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
