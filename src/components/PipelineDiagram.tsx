"use client";

import React from "react";

interface PipelineNodeProps {
  icon: string;
  label: string;
  active?: boolean;
}

function PipelineNode({ icon, label, active = false }: PipelineNodeProps) {
  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-full border px-5 py-3 font-mono text-[14px] uppercase leading-[1.2] tracking-[-0.02em] transition-colors ${
        active
          ? "border-off-black bg-parchment text-off-black"
          : "border-ash bg-parchment text-off-black"
      }`}
    >
      <span aria-hidden="true" className="text-[12px] text-graphite">
        {icon}
      </span>
      <span>{label}</span>
    </div>
  );
}

export function PipelineDiagram({ isActive }: { isActive?: boolean }) {
  return (
    <section
      id="pipeline"
      aria-label="Deterministic Clinical Pipeline"
      className="relative overflow-hidden rounded-[40px] border border-ash bg-parchment p-6 md:p-10"
    >
      {/* Atmospheric Mint radial glow at center hub */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 blur-[64px]"
        style={{
          background:
            "radial-gradient(circle, #a7fccd 0%, #a0b5eb 55%, transparent 80%)",
        }}
      />

      <div className="relative z-10 flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-ash pb-6">
          <div>
            <p className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
              ARCHITECTURE • TWO-STAGE RECONCILIATION
            </p>
            <h2 className="font-editorial mt-2 text-[32px] font-normal tracking-[-0.02em] text-off-black md:text-[40px]">
              Messy reality in, verified clinical structure out.
            </h2>
          </div>
          <span className="rounded-full border border-ash bg-parchment px-4 py-1.5 text-[12px] uppercase tracking-[-0.033em] text-graphite">
            {isActive ? "PIPELINE ACTIVE" : "DETERMINISTIC GATE READY"}
          </span>
        </div>

        {/* 3-Column Connected Node Diagram */}
        <div className="relative grid items-center gap-6 py-4 lg:grid-cols-[1fr_auto_1fr]">
          {/* Left Inputs */}
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <PipelineNode icon="[01]" label="Pill Bottle Photos" />
            <PipelineNode icon="[02]" label="Discharge & Sticky Notes" />
            <PipelineNode icon="[03]" label="Multilingual Voice Memo" />
          </div>

          {/* Center Hub */}
          <div className="relative flex flex-col items-center justify-center gap-3 px-4">
            <svg
              aria-hidden="true"
              viewBox="0 0 360 72"
              className="hidden h-12 w-72 text-ash lg:block"
              fill="none"
            >
              <path
                d="M12 12 C 120 12, 120 36, 180 36 C 240 36, 240 12, 348 12"
                stroke="#cecac8"
                strokeWidth="1"
              />
              <path
                d="M12 36 L 348 36"
                stroke="#a0b5eb"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <path
                d="M12 60 C 120 60, 120 36, 180 36 C 240 36, 240 60, 348 60"
                stroke="#cecac8"
                strokeWidth="1"
              />
            </svg>

            <div className="flex flex-col items-center gap-2 rounded-[40px] border border-ash bg-parchment/95 px-6 py-5 text-center">
              <span className="text-[12px] uppercase tracking-[-0.033em] text-smoke">
                STAGE 1 → STAGE 2
              </span>
              <PipelineNode
                icon="◆"
                label="Gemini 3.5 Flash-Lite"
                active={isActive}
              />
              <span className="text-[12px] text-smoke">↓ ZOD + SOURCE_REF</span>
              <PipelineNode
                icon="⛨"
                label="RxNav 3s + Safety Gate"
                active={isActive}
              />
            </div>
          </div>

          {/* Right Outputs */}
          <div className="flex flex-col items-start gap-3">
            <PipelineNode icon="[A]" label="Critical Interaction Alerts" />
            <PipelineNode icon="[B]" label="HL7 FHIR R4 Bundle" />
            <PipelineNode icon="[C]" label="Offline Scannable ER QR" />
          </div>
        </div>
      </div>
    </section>
  );
}
