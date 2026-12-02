import { describe, expect, it } from "vitest";
import {
  RXNAV_TIMEOUT_MS,
  isFallbackRulesLoaded,
  verifyMedicationsWithRxNav,
  type FetchLike,
} from "@/lib/rxnav";

describe("NIH RxNav client & offline fallback", () => {
  it("loads curated fallback interactions and allergy classes", () => {
    expect(isFallbackRulesLoaded()).toBe(true);
  });

  it("aborts hanging RxNav request at 3000ms and returns deterministic Warfarin+Ibuprofen fallback alert", async () => {
    const hangingFetch: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
      });

    const started = Date.now();
    const result = await verifyMedicationsWithRxNav(["Warfarin", "Ibuprofen"], {
      fetchFn: hangingFetch,
      timeoutMs: RXNAV_TIMEOUT_MS,
    });
    const elapsedMs = Date.now() - started;

    expect(elapsedMs).toBeLessThan(3200);
    expect(result.fallbackUsed).toBe(true);
    expect(result.rxcuis).toEqual(["11289", "5640"]);
    expect(result.alerts).toHaveLength(1);
    expect(result.alerts[0].severity).toBe("CRITICAL");
    expect(result.alerts[0].verification_source).toBe(
      "LOCAL_FALLBACK_DETERMINISTIC"
    );
  }, 6000);

  it("parses live RxNav JSON responses when available", async () => {
    const mockFetch: FetchLike = async (url) => {
      const s = String(url);
      if (s.includes("/rxcui.json") && s.includes("warfarin")) {
        return new Response(
          JSON.stringify({ idGroup: { rxnormId: ["11289"] } }),
          { status: 200 }
        );
      }
      if (s.includes("/rxcui.json") && s.includes("ibuprofen")) {
        return new Response(
          JSON.stringify({ idGroup: { rxnormId: ["5640"] } }),
          { status: 200 }
        );
      }
      if (s.includes("/interaction/list.json")) {
        return new Response(
          JSON.stringify({
            fullInteractionTypeGroup: [
              {
                fullInteractionType: [
                  {
                    interactionPair: [
                      {
                        severity: "high",
                        description:
                          "Warfarin and ibuprofen increase risk of GI bleeding.",
                        interactionConcept: [
                          { minConceptItem: { name: "Warfarin" } },
                          { minConceptItem: { name: "Ibuprofen" } },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response("Not found", { status: 404 });
    };

    const result = await verifyMedicationsWithRxNav(["Warfarin", "Ibuprofen"], {
      fetchFn: mockFetch,
    });
    expect(result.fallbackUsed).toBe(false);
    expect(result.rxcuis).toEqual(["11289", "5640"]);
    expect(result.alerts[0].verification_source).toBe(
      "NIH_RXNAV_DETERMINISTIC"
    );
    expect(result.alerts[0].severity).toBe("CRITICAL");
  });
});
