import { describe, expect, it } from "vitest";
import { loadSampleKit } from "@/lib/sampleKits";
import { GET as sampleKitGet } from "@/app/api/sample-kits/route";

describe("Synthetic Sample Crisis Kits", () => {
  it("loads elderly_fall kit offline with Warfarin+Ibuprofen critical alert, conflict, and signoff lock", async () => {
    const kit = await loadSampleKit("elderly_fall");
    expect(kit.request.images).toHaveLength(3);
    expect(kit.offline_packet.triage_urgency).toBe("CRITICAL");
    expect(kit.offline_packet.requires_signoff).toBe(true);
    expect(kit.offline_packet.conflicts).toHaveLength(1);
    expect(
      kit.offline_packet.interaction_alerts.some(
        (a) =>
          a.severity === "CRITICAL" &&
          a.pair.includes("Warfarin") &&
          a.pair.includes("Ibuprofen")
      )
    ).toBe(true);
  });

  it("loads pediatric_fever kit offline with Penicillin+Amoxicillin allergy cross-reaction", async () => {
    const kit = await loadSampleKit("pediatric_fever");
    expect(kit.request.images).toHaveLength(2);
    expect(kit.offline_packet.triage_urgency).toBe("CRITICAL");
    expect(kit.offline_packet.requires_signoff).toBe(true);
    expect(
      kit.offline_packet.interaction_alerts.some(
        (a) =>
          a.verification_source === "ALLERGY_CROSSCHECK_DETERMINISTIC" &&
          a.pair.includes("Penicillin") &&
          a.pair.includes("Amoxicillin")
      )
    ).toBe(true);
  });

  it("GET /api/sample-kits rejects unknown kit id with 400 and returns 200 for elderly_fall", async () => {
    const badRes = await sampleKitGet(
      new Request("http://localhost/api/sample-kits?kit=unknown")
    );
    expect(badRes.status).toBe(400);

    const okRes = await sampleKitGet(
      new Request("http://localhost/api/sample-kits?kit=elderly_fall")
    );
    expect(okRes.status).toBe(200);
  });
});
