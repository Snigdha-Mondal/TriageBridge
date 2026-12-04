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
): Promise<{ mime_type: "image/jpeg" | "image/png" | "image/webp"; base64_data: string }> {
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
    <section
      aria-label="Multimodal Intake"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            1. Messy Multimodal Intake
          </h2>
          <p className="text-sm text-slate-600">
            Upload up to 6 pill-bottle/paper photos, record a 60s voice memo, or
            load a 1-click synthetic Crisis Kit.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSession}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Clear Session
        </button>
      </div>

      {/* 1-Click Sample Crisis Kits */}
      <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-900">
            1-Click Offline Sample Crisis Kits (Zero PHI)
          </span>
          {activeKitTitle && (
            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
              Loaded: {activeKitTitle}
            </span>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={isLoadingKit !== null || isAnalyzing}
            onClick={() => onLoadSampleKit("elderly_fall")}
            className="rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
          >
            {isLoadingKit === "elderly_fall"
              ? "Loading Kit..."
              : "Load Crisis Kit: Elderly Fall"}
          </button>
          <button
            type="button"
            disabled={isLoadingKit !== null || isAnalyzing}
            onClick={() => onLoadSampleKit("pediatric_fever")}
            className="rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
          >
            {isLoadingKit === "pediatric_fever"
              ? "Loading Kit..."
              : "Load Crisis Kit: Pediatric Fever"}
          </button>
        </div>
      </div>

      {/* Photo Dropzone */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleImageFiles(e.dataTransfer.files);
          }}
          className="rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center"
        >
          <p className="text-sm font-medium text-slate-800">
            Pill Bottles, Discharge Papers & Notes ({images.length}/{MAX_IMAGES})
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Drag & drop JPEG/PNG/WEBP (auto-resized to 1600px max)
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => void handleImageFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Add Photos / Camera
          </button>

          {images.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2 text-left">
              {images.map((img, idx) => (
                <div
                  key={img.id}
                  className="relative overflow-hidden rounded-md border border-slate-200 bg-white"
                >
                  <img
                    src={img.base64_data}
                    alt={img.label}
                    className="h-20 w-full object-cover"
                  />
                  <div className="flex items-center justify-between px-1.5 py-1 text-[11px] text-slate-700">
                    <span className="truncate font-medium">{img.id}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${img.id}`}
                      onClick={() =>
                        onImagesChange(
                          images
                            .filter((_, i) => i !== idx)
                            .map((item, i) => ({ ...item, id: `img_${i + 1}` }))
                        )
                      }
                      className="text-red-600 hover:text-red-800"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Voice Memo & Language */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div>
            <p className="text-sm font-medium text-slate-800">
              Multilingual Voice Memo (Max 60s)
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Record Voice Memo
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700"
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
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Upload Audio
              </button>
            </div>

            {audio && (
              <div className="mt-3 flex items-center justify-between rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
                <audio controls src={audio.base64_data} className="h-8 max-w-[220px]" />
                <button
                  type="button"
                  onClick={() => onAudioChange(null)}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="mt-3">
            <label
              htmlFor="output-language"
              className="block text-xs font-medium text-slate-700"
            >
              Output Triage Language
            </label>
            <select
              id="output-language"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800"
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
      <div className="mt-4">
        <label
          htmlFor="caregiver-notes"
          className="block text-sm font-medium text-slate-800"
        >
          Caregiver / Paramedic Context Notes
        </label>
        <textarea
          id="caregiver-notes"
          rows={3}
          value={textNotes}
          onChange={(e) => onTextNotesChange(e.target.value)}
          placeholder="e.g., Patient feels dizzy since 6 PM; stopped the blue pill on Tuesday..."
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {(localError || errorMessage) && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {localError ?? errorMessage}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Prototype triage handoff assistant. Do not upload government IDs/SSNs;
          all session data lives strictly in volatile browser memory.
        </p>
        <button
          type="button"
          disabled={!hasAnyInput || isAnalyzing}
          onClick={onSubmitLive}
          className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAnalyzing
            ? "Analyzing with Gemini + RxNav..."
            : activeKitTitle
              ? "Re-run Live Gemini Extraction"
              : "Analyze & Verify Intake"}
        </button>
      </div>
    </section>
  );
}
