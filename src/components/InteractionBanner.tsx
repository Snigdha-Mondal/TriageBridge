"use client";

import React from "react";
import type { InteractionAlert } from "@/lib/schemas";

interface InteractionBannerProps {
  alerts: InteractionAlert[];
}

export function InteractionBanner({ alerts }: InteractionBannerProps) {
  if (alerts.length === 0) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        <span className="font-semibold">Deterministic Clinical Check:</span>{" "}
        No critical drug-drug or drug-allergy interactions detected across the
        extracted medications.
      </div>
    );
  }

  return (
    <div role="alert" aria-label="Critical Clinical Interaction Alerts" className="space-y-3">
      {alerts.map((alert, idx) => {
        const isCritical = alert.severity === "CRITICAL";
        return (
          <div
            key={`${alert.pair.join("-")}-${idx}`}
            className={`rounded-xl border-2 p-4 shadow-sm ${
              isCritical
                ? "border-red-600 bg-red-50 text-red-950"
                : "border-orange-500 bg-orange-50 text-orange-950"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-md px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white ${
                    isCritical ? "bg-red-700" : "bg-orange-600"
                  }`}
                >
                  {alert.severity} INTERACTION ALERT
                </span>
                <span className="text-base font-bold">
                  {alert.pair[0]} + {alert.pair[1]}
                </span>
              </div>
              <span className="rounded bg-white/80 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                {alert.verification_source}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{alert.mechanism}</p>
          </div>
        );
      })}
    </div>
  );
}
