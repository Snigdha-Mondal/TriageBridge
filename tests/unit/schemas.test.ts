import { describe, expect, it } from "vitest";
import {
  GeminiExtractionSchema,
  TriagePacketSchema,
  TriageRequestSchema,
  getBase64ByteLength,
} from "@/lib/schemas";

const VALID_TINY_BASE64 = Buffer.from("synthetic-test-payload").toString("base64");

describe("TriageBridge Zod schemas", () => {
  it("calculates decoded byte length for plain and data-URL base64 strings", () => {
    expect(getBase64ByteLength(VALID_TINY_BASE64)).toBe(22);
    expect(
      getBase64ByteLength(`data:image/jpeg;base64,${VALID_TINY_BASE64}`)
    ).toBe(22);
    expect(getBase64ByteLength("")).toBe(0);
  });

  it("rejects empty / 0-byte audio and requests with no modalities", () => {
    const emptyReq = TriageRequestSchema.safeParse({
      images: [],
      text_notes: "   ",
    });
    expect(emptyReq.success).toBe(false);

    const zeroByteAudio = TriageRequestSchema.safeParse({
      audio: {
        mime_type: "audio/webm",
        base64_data: "data:audio/webm;base64,",
        duration_sec: 5,
      },
    });
    expect(zeroByteAudio.success).toBe(false);
  });

  it("rejects audio longer than 60s and > 6 images", () => {
    const tooLongAudio = TriageRequestSchema.safeParse({
      audio: {
        mime_type: "audio/mp3",
        base64_data: VALID_TINY_BASE64,
        duration_sec: 61,
      },
    });
    expect(tooLongAudio.success).toBe(false);

    const tooManyImages = TriageRequestSchema.safeParse({
      images: Array.from({ length: 7 }, (_, i) => ({
        id: `img_${i + 1}`,
        mime_type: "image/jpeg",
        base64_data: VALID_TINY_BASE64,
      })),
    });
    expect(tooManyImages.success).toBe(false);
  });

  it("rejects malformed Gemini output missing source_ref", () => {
    const badOutput = GeminiExtractionSchema.safeParse({
      triage_urgency: "HIGH",
      chief_complaint: {
        summary: "Dizziness",
        confidence: 0.9,
      },
      allergies: [],
      medications: [
        {
          raw_name: "Coumadin 5mg",
          generic_name: "Warfarin",
          dosage: "5 mg",
          confidence: 0.95,
        },
      ],
      conflicts: [],
    });
    expect(badOutput.success).toBe(false);
  });

  it("accepts a valid TriagePacket", () => {
    const validPacket = TriagePacketSchema.safeParse({
      packet_id: "tb_20261202_001",
      triage_urgency: "HIGH",
      chief_complaint: {
        summary: "Acute dizziness since 6 PM",
        source_ref: "audio_clip (0:02-0:08)",
        confidence: 0.94,
      },
      allergies: [
        {
          substance: "Penicillin",
          reaction: "Hives",
          status: "VERIFIED",
          confidence: 0.96,
          source_ref: "img_1 (header)",
        },
      ],
      medications: [
        {
          id: "med_1",
          raw_name: "Coumadin 5mg",
          generic_name: "Warfarin",
          rxcui: null,
          dosage: "5 mg",
          frequency: "Once daily",
          last_taken: "Unknown — ask caregiver",
          status: "VERIFIED",
          confidence: 0.95,
          source_ref: "img_1 (pill bottle)",
        },
      ],
      interaction_alerts: [],
      conflicts: [],
      requires_signoff: false,
    });
    expect(validPacket.success).toBe(true);
  });
});
