import fallbackData from "../../data/interactions_fallback.json";
import type { InteractionAlert } from "./schemas";

export const RXNAV_TIMEOUT_MS = 3000;
const RXNAV_BASE_URL = "https://rxnav.nlm.nih.gov/REST";

export interface FallbackDrugInteraction {
  drug_a: string;
  drug_b: string;
  severity: "MODERATE" | "HIGH" | "CRITICAL";
  mechanism: string;
}

export interface FallbackAllergyClass {
  allergy_keyword: string;
  class_name: string;
  cross_reactive_drugs: string[];
}

export interface FallbackRuleset {
  version: string;
  source: string;
  known_rxcuis: Record<string, string>;
  drug_interactions: FallbackDrugInteraction[];
  allergy_classes: FallbackAllergyClass[];
}

const typedFallback = fallbackData as FallbackRuleset;

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

export function isFallbackRulesLoaded(): boolean {
  return (
    Array.isArray(typedFallback.drug_interactions) &&
    typedFallback.drug_interactions.length > 0 &&
    Array.isArray(typedFallback.allergy_classes)
  );
}

export function getFallbackRuleset(): FallbackRuleset {
  return typedFallback;
}

export function normalizeDrugName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|units|%)\b/gi, " ")
    .replace(/\b(sodium|hydrochloride|hcl|tartrate|succinate|calcium|potassium|er|xr|sr|dr)\b/gi, " ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWithTimeout(
  url: string,
  fetchFn: FetchLike,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function lookupRxCuiWithStatus(
  genericName: string,
  options?: { fetchFn?: FetchLike; timeoutMs?: number }
): Promise<{ rxcui: string | null; networkFailed: boolean }> {
  const fetchFn = options?.fetchFn ?? fetch;
  const timeoutMs = options?.timeoutMs ?? RXNAV_TIMEOUT_MS;
  const normalized = normalizeDrugName(genericName);
  if (!normalized) return { rxcui: null, networkFailed: false };

  try {
    const url = `${RXNAV_BASE_URL}/rxcui.json?name=${encodeURIComponent(normalized)}&search=2`;
    const res = await fetchWithTimeout(url, fetchFn, timeoutMs);
    if (res.ok) {
      const data = (await res.json()) as {
        idGroup?: { rxnormId?: string[] };
      };
      const firstId = data?.idGroup?.rxnormId?.[0];
      if (firstId && firstId.trim().length > 0) {
        return { rxcui: firstId.trim(), networkFailed: false };
      }
      return {
        rxcui: typedFallback.known_rxcuis[normalized] ?? null,
        networkFailed: false,
      };
    }
    return {
      rxcui: typedFallback.known_rxcuis[normalized] ?? null,
      networkFailed: true,
    };
  } catch {
    // Timeout or network failure -> fall back deterministically below.
    return {
      rxcui: typedFallback.known_rxcuis[normalized] ?? null,
      networkFailed: true,
    };
  }
}

export async function lookupRxCui(
  genericName: string,
  options?: { fetchFn?: FetchLike; timeoutMs?: number }
): Promise<string | null> {
  const result = await lookupRxCuiWithStatus(genericName, options);
  return result.rxcui;
}

function mapRxNavSeverity(rawSeverity?: string): "MODERATE" | "HIGH" | "CRITICAL" {
  const s = (rawSeverity ?? "").toLowerCase();
  if (s.includes("high") || s.includes("severe") || s.includes("contraindicated")) {
    return "CRITICAL";
  }
  return "HIGH";
}

function pairKey(a: string, b: string): string {
  return [normalizeDrugName(a), normalizeDrugName(b)].sort().join("::");
}

export function findFallbackInteractions(
  genericNames: string[]
): InteractionAlert[] {
  const normalizedList = genericNames
    .map((name) => ({ original: name.trim(), norm: normalizeDrugName(name) }))
    .filter((entry) => entry.norm.length > 0);

  const alerts: InteractionAlert[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < normalizedList.length; i++) {
    for (let j = i + 1; j < normalizedList.length; j++) {
      const a = normalizedList[i];
      const b = normalizedList[j];
      if (a.norm === b.norm) continue;

      const match = typedFallback.drug_interactions.find(
        (rule) =>
          (rule.drug_a === a.norm && rule.drug_b === b.norm) ||
          (rule.drug_a === b.norm && rule.drug_b === a.norm)
      );

      if (match) {
        const key = pairKey(a.norm, b.norm);
        if (!seen.has(key)) {
          seen.add(key);
          alerts.push({
            severity: match.severity,
            pair: [a.original, b.original],
            mechanism: match.mechanism,
            verification_source: "LOCAL_FALLBACK_DETERMINISTIC",
          });
        }
      }
    }
  }

  return alerts;
}

export interface RxNavVerificationResult {
  rxcuis: Array<string | null>;
  alerts: InteractionAlert[];
  fallbackUsed: boolean;
}

export async function verifyMedicationsWithRxNav(
  genericNames: string[],
  options?: { fetchFn?: FetchLike; timeoutMs?: number }
): Promise<RxNavVerificationResult> {
  const fetchFn = options?.fetchFn ?? fetch;
  const timeoutMs = options?.timeoutMs ?? RXNAV_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;

  const lookupResults = await Promise.all(
    genericNames.map((name) =>
      lookupRxCuiWithStatus(name, { fetchFn, timeoutMs })
    )
  );

  const rxcuis = lookupResults.map((r) => r.rxcui);
  const anyLookupFailed = lookupResults.some((r) => r.networkFailed);
  const validRxCuis = rxcuis.filter((id): id is string => Boolean(id));
  const rxnavAlerts: InteractionAlert[] = [];
  let fallbackUsed = anyLookupFailed;
  const remainingMs = deadline - Date.now();

  if (!anyLookupFailed && remainingMs > 50 && validRxCuis.length >= 2) {
    try {
      const url = `${RXNAV_BASE_URL}/interaction/list.json?rxcuis=${encodeURIComponent(validRxCuis.join("+"))}`;
      const res = await fetchWithTimeout(url, fetchFn, remainingMs);
      if (res.ok) {
        const payload = (await res.json()) as {
          fullInteractionTypeGroup?: Array<{
            fullInteractionType?: Array<{
              interactionPair?: Array<{
                severity?: string;
                description?: string;
                interactionConcept?: Array<{
                  minConceptItem?: { name?: string };
                }>;
              }>;
            }>;
          }>;
        };

        for (const group of payload.fullInteractionTypeGroup ?? []) {
          for (const typeItem of group.fullInteractionType ?? []) {
            for (const pair of typeItem.interactionPair ?? []) {
              const nameA = pair.interactionConcept?.[0]?.minConceptItem?.name;
              const nameB = pair.interactionConcept?.[1]?.minConceptItem?.name;
              if (nameA && nameB && pair.description) {
                rxnavAlerts.push({
                  severity: mapRxNavSeverity(pair.severity),
                  pair: [nameA, nameB],
                  mechanism: pair.description,
                  verification_source: "NIH_RXNAV_DETERMINISTIC",
                });
              }
            }
          }
        }
      } else {
        fallbackUsed = true;
      }
    } catch {
      fallbackUsed = true;
    }
  } else {
    fallbackUsed = true;
  }

  // Always cross-check curated deterministic fallback matrix to guarantee 100% recall
  // for critical ER pairs even if NIH interaction endpoints are unavailable or timed out.
  const localAlerts = findFallbackInteractions(genericNames);
  if (localAlerts.length > 0 && rxnavAlerts.length === 0) {
    fallbackUsed = true;
  }

  const merged = new Map<string, InteractionAlert>();
  for (const alert of [...rxnavAlerts, ...localAlerts]) {
    const key = pairKey(alert.pair[0], alert.pair[1]);
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, alert);
    } else if (alert.severity === "CRITICAL" && existing.severity !== "CRITICAL") {
      merged.set(key, alert);
    }
  }

  return {
    rxcuis,
    alerts: Array.from(merged.values()),
    fallbackUsed,
  };
}
