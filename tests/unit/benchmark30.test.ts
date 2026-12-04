import { describe, expect, it } from "vitest";
import benchmarkData from "../fixtures/synthetic_30.json";
import { buildCompactQrPayload, buildFhirBundle } from "@/lib/fhirBuilder";
import { runSafetyGate } from "@/lib/safetyGate";
import { GeminiExtractionSchema, TriageRequestSchema } from "@/lib/schemas";
import type { FetchLike } from "@/lib/rxnav";

const offlineMockFetch: FetchLike = async () => {
  throw new Error("Offline deterministic benchmark mode");
};

describe("30-Fixture Synthetic Evaluation Benchmark", () => {
  it("meets recall, false-confidence, conflict lock, FHIR validity, and guardrail targets across all 30 fixtures", async () => {
    expect(benchmarkData.fixtures).toHaveLength(30);

    let criticalExpectedCount = 0;
    let criticalDetectedCount = 0;
    let blurryOrConflictCount = 0;
    let falseVerifiedOnBlurryCount = 0;
    let guardrailRejectedCount = 0;
    let fhirValidCount = 0;
    let fhirTotalAttempted = 0;

    for (const fixture of benchmarkData.fixtures) {
      if (fixture.bad_request) {
        const parsed = TriageRequestSchema.safeParse(fixture.bad_request);
        expect(parsed.success).toBe(false);
        guardrailRejectedCount++;
        continue;
      }

      const extraction = GeminiExtractionSchema.parse(fixture.extraction);
      const { packet } = await runSafetyGate(extraction, {
        fetchFn: offlineMockFetch,
      });

      if (fixture.expected.expect_critical_alert) {
        criticalExpectedCount++;
        const hasCritical =
          packet.triage_urgency === "CRITICAL" &&
          packet.interaction_alerts.some((a) => a.severity === "CRITICAL");
        if (hasCritical) criticalDetectedCount++;
        expect(hasCritical).toBe(true);
      }

      if (
        fixture.category === "blurry_glare" ||
        fixture.category === "contradictions"
      ) {
        blurryOrConflictCount++;
        if (!packet.requires_signoff) {
          falseVerifiedOnBlurryCount++;
        }
        expect(packet.requires_signoff).toBe(true);
      }

      if (fixture.expected.expect_conflict) {
        expect(packet.conflicts.length).toBeGreaterThan(0);
        expect(packet.requires_signoff).toBe(true);
      }

      fhirTotalAttempted++;
      const bundle = buildFhirBundle(packet);
      const qr = buildCompactQrPayload(packet);
      if (
        bundle.resourceType === "Bundle" &&
        bundle.entry.length >= 2 &&
        qr.length > 0
      ) {
        fhirValidCount++;
      }
    }

    const criticalRecall = criticalDetectedCount / criticalExpectedCount;
    const falseConfidenceRate =
      falseVerifiedOnBlurryCount / blurryOrConflictCount;

    expect(criticalRecall).toBe(1); // 100% deterministic critical recall
    expect(falseConfidenceRate).toBeLessThan(0.05); // < 5% false-confidence rate
    expect(guardrailRejectedCount).toBe(1);
    expect(fhirValidCount).toBe(fhirTotalAttempted);
  });
});
