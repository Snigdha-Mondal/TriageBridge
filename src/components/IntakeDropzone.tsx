"use client";

import React, { useRef, useState } from "react";
import type { SampleKitId } from "@/lib/sampleKits";

export interface ClientImageInput {
  id: string;
  mime_type: "image/jpeg" | "image/png" | "image/webp";
  base64_data: string;
  label: string;
}

export interface ClientAudioInput {
  mime_type: "audio/wav" | "audio/mpeg" | "audio/mp3" | "audio/webm";
  base64_data: string;
  duration_sec: number;
}

interface IntakeDropzoneProps {
  images: ClientImageInput[];
  audio: ClientAudioInput | null;
  textNotes: string;
  language: string;
  isAnalyzing: boolean;
  isLoadingKit: SampleKitId | null;
  activeKitTitle: string | null;
  errorMessage: string | null;
  onImagesChange: (images: ClientImageInput[]) => void;
  onAudioChange: (audio: ClientAudioInput | null) => void;
  onTextNotesChange: (notes: string) => void;
  onLanguageChange: (lang: string) => void;
  onLoadSampleKit: (kitId: SampleKitId) => void;
  onSubmitLive: () => void;
  onClearSession: () => void;
}

const MAX_EDGE_PX = 1600;
const MAX_IMAGES = 6;
const MAX_AUDIO_SEC = 60;

async function resizeImageToDataUrl(
  file: File
): Promise<{
  mime_type: "image/jpeg" | "image/png" | "image/webp";
  base64_data: string;
}> {
  const allowedMime: "image/jpeg" | "image/png" | "image/webp" =
    file.type === "image/png"
      ? "image/png"
      : file.type === "image/webp"
        ? "image/webp"
        : "image/jpeg";

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported or corrupt image"));
      img.onload = () => {
        const longest = Math.max(img.width, img.height);
        const scale = longest > MAX_EDGE_PX ? MAX_EDGE_PX / longest : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const outputMime =
          allowedMime === "image/png" ? "image/png" : "image/jpeg";
        const dataUrl = canvas.toDataURL(outputMime, 0.85);
        resolve({ mime_type: outputMime, base64_data: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read audio"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

export function IntakeDropzone({
  images,
  audio,
  textNotes,
  language,
  isAnalyzing,
  isLoadingKit,
  activeKitTitle,
  errorMessage,
  onImagesChange,
  onAudioChange,
  onTextNotesChange,
  onLanguageChange,
  onLoadSampleKit,
  onSubmitLive,
  onClearSession,
}: IntakeDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleImageFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setLocalError(`Maximum ${MAX_IMAGES} images allowed per triage intake.`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    const nextImages: ClientImageInput[] = [...images];

    for (const file of selected) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setLocalError("Only JPEG, PNG, or WEBP photos are supported.");
        continue;
      }
      try {
        const resized = await resizeImageToDataUrl(file);
        nextImages.push({
          id: `img_${nextImages.length + 1}`,
          mime_type: resized.mime_type,
          base64_data: resized.base64_data,
          label: file.name,
        });
      } catch {
        setLocalError(`Could not process image ${file.name}.`);
      }
    }

    onImagesChange(nextImages);
  }

  async function handleAudioFile(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    setLocalError(null);

    const mimeMap: Record<string, ClientAudioInput["mime_type"]> = {
      "audio/wav": "audio/wav",
      "audio/wave": "audio/wav",
      "audio/mpeg": "audio/mpeg",
      "audio/mp3": "audio/mp3",
      "audio/webm": "audio/webm",
    };

    const mappedMime = mimeMap[file.type];
    if (!mappedMime) {
      setLocalError("Supported audio formats: WAV, MP3, or WEBM.");
      return;
    }
    if (file.size === 0) {
      setLocalError("Audio file is empty (0 bytes).");
      return;
    }

    const dataUrl = await readBlobAsDataUrl(file);
    onAudioChange({
      mime_type: mappedMime,
      base64_data: dataUrl,
      duration_sec: 15,
    });
  }

  async function startRecording() {
    setLocalError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setLocalError("Microphone recording is unavailable in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setIsRecording(false);
        const durationSec = Math.min(
          MAX_AUDIO_SEC,
          Math.max(1, Number(((Date.now() - startedAt) / 1000).toFixed(1)))
        );
        const blob = new Blob(chunks, { type: "audio/webm" });
        if (blob.size > 0) {
          const dataUrl = await readBlobAsDataUrl(blob);
          onAudioChange({
            mime_type: "audio/webm",
            base64_data: dataUrl,
            duration_sec: durationSec,
          });
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSec(0);

      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setRecordingSec(elapsed);
        if (elapsed >= MAX_AUDIO_SEC) {
          recorder.stop();
        }
      }, 500);
    } catch {
      setLocalError("Microphone permission denied or unavailable.");
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
  }

  const hasAnyInput =
    images.length > 0 || Boolean(audio) || textNotes.trim().length > 0;

  return (
    <section id="intake" aria-label="Multimodal Intake" className="space-y-6">
      {/* Elevated Feature Card (Periwinkle Mist) — Sample Crisis Kits */}
      <div className="relative overflow-hidden rounded-[40px] bg-periwinkle-mist p-6 md:p-10">
        {/* Decorative gradient illustration on right side per design.md */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 rounded-full opacity-75 blur-[48px]"
          style={{
            background:
              "linear-gradient(135deg, #ff9473 0%, #a0b5eb 55%, #a7fccd 100%)",
          }}
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-off-black/30 bg-parchment/80 px-3.5 py-1 text-[12px] uppercase tracking-[-0.033em] text-off-black">
                ZERO-PHI DEMO FIXTURES
              </span>
              {activeKitTitle && (
                <span className="rounded-full border border-off-black bg-off-black px-3.5 py-1 text-[12px] uppercase tracking-[-0.033em] text-parchment">
                  LOADED: {activeKitTitle}
                </span>
              )}
            </div>
            <h3 className="font-editorial mt-4 text-[24px] font-normal tracking-[-0.02em] text-off-black md:text-[32px]">
              1-Click Offline Sample Crisis Kits
            </h3>
            <p className="mt-2 text-[16px] leading-[1.35] tracking-[-0.025em] text-graphite">
              Load synthetic pill-bottle labels, smudged prescriptions, and
              caregiver sticky notes to test deterministic safety gating without
              a microphone.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isLoadingKit !== null || isAnalyzing}
              onClick={() => onLoadSampleKit("elderly_fall")}
              className="rounded-[100px] bg-off-black px-7 py-3.5 text-[14px] uppercase tracking-[-0.02em] text-parchment transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isLoadingKit === "elderly_fall"
                ? "Loading Kit..."
                : "Load Crisis Kit: Elderly Fall"}
            </button>
            <button
              type="button"
              disabled={isLoadingKit !== null || isAnalyzing}
              onClick={() => onLoadSampleKit("pediatric_fever")}
              className="rounded-[100px] border border-off-black bg-transparent px-7 py-3.5 text-[14px] uppercase tracking-[-0.02em] text-off-black transition-colors hover:bg-off-black hover:text-parchment disabled:opacity-50"
            >
              {isLoadingKit === "pediatric_fever"
                ? "Loading Kit..."
                : "Load Crisis Kit: Pediatric Fever"}
            </button>
          </div>
        </div>
      </div>

      {/* Main Intake Card on Parchment */}
      <div className="rounded-[40px] border border-ash bg-parchment p-6 md:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ash pb-6">
          <div>
            <span className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[-0.033em] text-smoke">
              <span>[01]</span>
              <span>STEP ONE • INTAKE WORKSPACE</span>
            </span>
            <h2 className="font-editorial mt-2 text-[32px] font-normal tracking-[-0.02em] text-off-black md:text-[40px]">
              Messy Multimodal Intake
            </h2>
            <p className="mt-2 max-w-2xl text-[16px] leading-[1.35] tracking-[-0.025em] text-graphite">
              Attach up to 6 photos (resized client-side to 1600px), record a
              voice memo up to 60s, or enter caregiver notes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClearSession}
            className="rounded-[100px] border border-off-black bg-transparent px-6 py-3 text-[14px] uppercase tracking-[-0.02em] text-off-black transition-colors hover:bg-off-black hover:text-parchment"
          >
            Clear Session
          </button>
        </div>

        {/* Photo + Audio Grid */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {/* Photo Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleImageFiles(e.dataTransfer.files);
            }}
            className="flex flex-col justify-between rounded-[40px] border border-ash bg-parchment p-6 md:p-8"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                  IMAGES ({images.length}/{MAX_IMAGES})
                </span>
                <span className="rounded-full border border-ash px-3 py-0.5 text-[12px] uppercase tracking-[-0.033em] text-graphite">
                  JPEG / PNG / WEBP
                </span>
              </div>
              <h3 className="font-editorial mt-3 text-[24px] font-normal tracking-[-0.02em] text-off-black">
                Pill Bottles & Papers
              </h3>
              <p className="mt-2 text-[14px] leading-[1.35] tracking-[-0.02em] text-graphite">
                Drag & drop crooked labels, discharge summaries, or sticky
                notes. Downscaled in browser before transmission.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => void handleImageFiles(e.target.files)}
            />

            {images.length > 0 && (
              <div className="mt-5 grid grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-[20px] border border-ash bg-parchment"
                  >
                    <img
                      src={img.base64_data}
                      alt={img.label}
                      className="h-20 w-full object-cover"
                    />
                    <div className="flex items-center justify-between border-t border-ash px-2.5 py-1.5 text-[12px] uppercase text-off-black">
                      <span className="truncate">{img.id}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${img.id}`}
                        onClick={() =>
                          onImagesChange(
                            images
                              .filter((_, i) => i !== idx)
                              .map((item, i) => ({
                                ...item,
                                id: `img_${i + 1}`,
                              }))
                          )
                        }
                        className="text-graphite hover:text-off-black"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-[100px] border border-off-black bg-transparent px-6 py-3 text-[14px] uppercase tracking-[-0.02em] text-off-black transition-colors hover:bg-off-black hover:text-parchment"
              >
                Add Photos / Camera →
              </button>
            </div>
          </div>

          {/* Voice Memo & Language */}
          <div className="flex flex-col justify-between rounded-[40px] border border-ash bg-parchment p-6 md:p-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                  AUDIO MEMO (MAX 60S)
                </span>
                <span className="rounded-full border border-ash px-3 py-0.5 text-[12px] uppercase tracking-[-0.033em] text-graphite">
                  MULTILINGUAL
                </span>
              </div>
              <h3 className="font-editorial mt-3 text-[24px] font-normal tracking-[-0.02em] text-off-black">
                Voice Context & Language
              </h3>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="rounded-[100px] bg-off-black px-6 py-3 text-[14px] uppercase tracking-[-0.02em] text-parchment transition-opacity hover:opacity-90"
                  >
                    Record Voice Memo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="rounded-[100px] bg-crimson px-6 py-3 text-[14px] uppercase tracking-[-0.02em] text-parchment"
                  >
                    Stop Recording ({recordingSec}s / 60s)
                  </button>
                )}

                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/wav,audio/mpeg,audio/mp3,audio/webm"
                  className="hidden"
                  onChange={(e) => void handleAudioFile(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="rounded-[100px] border border-off-black bg-transparent px-6 py-3 text-[14px] uppercase tracking-[-0.02em] text-off-black transition-colors hover:bg-off-black hover:text-parchment"
                >
                  Upload Audio
                </button>
              </div>

              {audio && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-full border border-ash bg-parchment px-4 py-2">
                  <audio
                    controls
                    src={audio.base64_data}
                    className="h-8 max-w-[220px]"
                  />
                  <button
                    type="button"
                    onClick={() => onAudioChange(null)}
                    className="text-[12px] uppercase tracking-[-0.033em] text-off-black underline"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6">
              <label
                htmlFor="output-language"
                className="block text-[12px] uppercase tracking-[-0.033em] text-smoke"
              >
                Output Triage Language
              </label>
              <select
                id="output-language"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="mt-2 w-full rounded-full border border-ash bg-parchment px-5 py-3 text-[14px] text-off-black focus:border-off-black focus:outline-none"
              >
                <option value="en">English (en)</option>
                <option value="es">Spanish (es)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="fr">French (fr)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Caregiver Notes */}
        <div className="mt-6">
          <label
            htmlFor="caregiver-notes"
            className="block text-[12px] uppercase tracking-[-0.033em] text-smoke"
          >
            Caregiver / Paramedic Context Notes
          </label>
          <textarea
            id="caregiver-notes"
            rows={3}
            value={textNotes}
            onChange={(e) => onTextNotesChange(e.target.value)}
            placeholder="e.g., Patient feels dizzy since 6 PM; stopped the blue pill on Tuesday..."
            className="mt-2 w-full rounded-[24px] border border-ash bg-parchment px-5 py-4 text-[16px] leading-[1.35] tracking-[-0.025em] text-off-black placeholder:text-smoke focus:border-off-black focus:outline-none"
          />
        </div>

        {(localError || errorMessage) && (
          <div
            role="alert"
            className="mt-4 rounded-[24px] border border-crimson bg-coral/25 px-5 py-3.5 text-[14px] text-off-black"
          >
            {localError ?? errorMessage}
          </div>
        )}

        {/* Single Primary Lake Blue CTA */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-ash pt-6">
          <p className="max-w-xl text-[12px] uppercase leading-[1.4] tracking-[-0.033em] text-smoke">
            PROTOTYPE TRIAGE ASSISTANT • DO NOT UPLOAD GOVERNMENT IDS OR REAL
            PHI • ALL DATA LIVES STRICTLY IN VOLATILE BROWSER MEMORY
          </p>
          <button
            type="button"
            disabled={!hasAnyInput || isAnalyzing}
            onClick={onSubmitLive}
            className="rounded-[100px] bg-lake-blue px-8 py-4 text-[14px] uppercase tracking-[-0.02em] text-parchment transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:bg-periwinkle-mist disabled:text-graphite"
          >
            {isAnalyzing
              ? "Analyzing with Gemini + RxNav ▸"
              : activeKitTitle
                ? "Re-run Live Gemini Extraction ▸"
                : "Analyze & Verify Intake ▸"}
          </button>
        </div>
      </div>
    </section>
  );
}
