"use client";

import React from "react";
import type { InteractionAlert } from "@/lib/schemas";

interface InteractionBannerProps {
  alerts: InteractionAlert[];
}

export function InteractionBanner({ alerts }: InteractionBannerProps) {
  if (alerts.length === 0) {
    return (
      <div className="rounded-[40px] border border-ash bg-mint/45 px-6 py-5 md:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-off-black bg-mint px-3.5 py-1 text-[12px] uppercase tracking-[-0.033em] text-off-black">
              DETERMINISTIC CHECK CLEAR
            </span>
            <span className="text-[16px] leading-[1.35] tracking-[-0.025em] text-off-black">
              No critical drug-drug or drug-allergy interactions detected across
              extracted medications.
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      aria-label="Critical Clinical Interaction Alerts"
      className="space-y-4"
    >
      {alerts.map((alert, idx) => {
        const isCritical = alert.severity === "CRITICAL";
        return (
          <div
            key={`${alert.pair.join("-")}-${idx}`}
            className={`rounded-[40px] border p-6 md:p-10 ${
              isCritical
                ? "border-crimson bg-coral/35 text-off-black"
                : "border-off-black bg-gold/45 text-off-black"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-off-black/15 pb-4">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-full px-4 py-1 text-[12px] font-medium uppercase tracking-[-0.033em] ${
                    isCritical
                      ? "bg-crimson text-parchment"
                      : "bg-off-black text-parchment"
                  }`}
                >
                  {alert.severity} INTERACTION ALERT
                </span>
                <span className="font-editorial text-[24px] font-normal tracking-[-0.02em] text-off-black">
                  {alert.pair[0]} + {alert.pair[1]}
                </span>
              </div>
              <span className="rounded-full border border-off-black/30 bg-parchment/80 px-3.5 py-1 text-[12px] uppercase tracking-[-0.033em] text-off-black">
                {alert.verification_source}
              </span>
            </div>
            <p className="mt-4 text-[16px] leading-[1.35] tracking-[-0.025em] text-off-black">
              {alert.mechanism}
            </p>
          </div>
        );
      })}
    </div>
  );
}
