"use client";

import React, { useState } from "react";

const FAQ_ITEMS = [
  {
    q: "Why does TriageBridge separate Gemini extraction from deterministic clinical rules?",
    a: "Large multimodal models excel at reading rotated pill labels, handwriting, and panicked multilingual audio, but must never be the sole authority on lethal drug interactions. Gemini structures and cites source_ref evidence; deterministic TypeScript (rxnav.ts and safetyGate.ts) runs NIH RxNav lookups, the 50-pair local fallback matrix, and hard confidence locks.",
  },
  {
    q: "What happens if hospital Wi-Fi drops or NIH RxNav times out?",
    a: "Every external RxNav call shares a strict 3000ms AbortController timeout budget. If RxNav is unreachable or slow, TriageBridge falls back deterministically to data/interactions_fallback.json covering high-risk emergency interactions and drug-class allergy cross-checks.",
  },
  {
    q: "When does the handoff gate lock FHIR and QR export?",
    a: "Effective confidence is penalized deterministically for missing RxCUIs (-0.20) or missing dosages (-0.25). Any record under 0.75, missing frequency, or flagged in a cross-source conflict sets requires_signoff = true and blocks ER Triage Card and QR export until a human confirms or edits it.",
  },
  {
    q: "Is any patient health information stored on a server or in localStorage?",
    a: "No. Images are downscaled client-side in canvas, processed strictly in volatile request/browser memory, and discarded when you click Clear Session or close the tab. Server logs record only anonymized request_id, status, and latency in milliseconds.",
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" aria-label="Frequently Asked Questions" className="pt-4">
      <div className="border-b border-ash pb-6">
        <h2 className="font-editorial text-[32px] font-normal tracking-[-0.02em] text-off-black md:text-[48px]">
          Frequently Asked Questions
        </h2>
      </div>

      <div>
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          const isLast = idx === FAQ_ITEMS.length - 1;
          return (
            <div
              key={item.q}
              className={`${
                isLast
                  ? "pt-8 pb-6 md:pt-10 md:pb-8"
                  : "border-b border-ash py-8 md:py-10"
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-6 text-left"
              >
                <span className="font-editorial text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-off-black md:text-[24px]">
                  {item.q}
                </span>
                <span
                  aria-hidden="true"
                  className={`shrink-0 font-mono text-[20px] text-off-black transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                >
                  ↓
                </span>
              </button>
              {isOpen && (
                <p className="mt-4 max-w-4xl text-[16px] leading-[1.35] tracking-[-0.025em] text-graphite">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
