import { z } from "zod";

export const MAX_PAYLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_IMAGES = 6;
export const MAX_AUDIO_DURATION_SEC = 60;

export const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_AUDIO_MIMES = [
  "audio/wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/webm",
] as const;

export const TriageUrgencySchema = z.enum([
  "LOW",
  "MODERATE",
  "HIGH",
  "CRITICAL",
]);
export type TriageUrgency = z.infer<typeof TriageUrgencySchema>;

export const VerificationStatusSchema = z.enum([
  "VERIFIED",
  "NEEDS_CONFIRM",
  "CONFLICT",
  "CRITICAL_ALERT",
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

/**
 * Estimates decoded byte length of a base64 string (stripping optional data-URL prefix).
 */
export function getBase64ByteLength(input: string): number {
  const cleaned = input.includes(",") ? input.split(",")[1] ?? "" : input;
  const trimmed = cleaned.trim().replace(/\s+/g, "");
  if (!trimmed) return 0;
  const padding = trimmed.endsWith("==") ? 2 : trimmed.endsWith("=") ? 1 : 0;
  return Math.floor((trimmed.length * 3) / 4) - padding;
}

const NonEmptyBase64Schema = z
  .string()
  .min(1, "Base64 payload must not be empty")
  .refine((val) => getBase64ByteLength(val) > 0, {
    message: "Media payload must not be 0 bytes",
  });

export const TriageImageInputSchema = z.object({
  id: z.string().min(1),
  mime_type: z.enum(ALLOWED_IMAGE_MIMES),
  base64_data: NonEmptyBase64Schema,
  label: z.string().optional(),
});

export const TriageAudioInputSchema = z.object({
  mime_type: z.enum(ALLOWED_AUDIO_MIMES),
  base64_data: NonEmptyBase64Schema,
  duration_sec: z
    .number()
    .positive("Audio duration must be > 0")
    .max(MAX_AUDIO_DURATION_SEC, `Audio must be <= ${MAX_AUDIO_DURATION_SEC}s`),
});

export const TriageRequestSchema = z
  .object({
    request_id: z.string().min(1).optional(),
    timestamp_iso: z.string().min(1).optional(),
    images: z
      .array(TriageImageInputSchema)
      .max(MAX_IMAGES, `At most ${MAX_IMAGES} images are allowed`)
      .default([]),
    audio: TriageAudioInputSchema.optional(),
    text_notes: z.string().max(10_000).optional(),
    preferred_output_language: z.string().min(2).max(16).default("en"),
  })
  .refine(
    (data) =>
      data.images.length > 0 ||
      Boolean(data.audio) ||
      Boolean(data.text_notes && data.text_notes.trim().length > 0),
    {
      message: "At least one image, audio clip, or text note is required",
    }
  );

export type TriageRequest = z.infer<typeof TriageRequestSchema>;

const ConfidenceScoreSchema = z.number().min(0).max(1);

export const GeminiChiefComplaintSchema = z.object({
  summary: z.string().min(1),
  source_ref: z.string().min(1),
  confidence: ConfidenceScoreSchema,
});

export const GeminiAllergySchema = z.object({
  substance: z.string().min(1),
  reaction: z.string().default("Not specified"),
  confidence: ConfidenceScoreSchema,
  source_ref: z.string().min(1),
});

export const GeminiMedicationSchema = z.object({
  raw_name: z.string().min(1),
  generic_name: z.string().min(1),
  dosage: z.string().min(1),
  frequency: z.string().optional(),
  last_taken: z.string().optional(),
  confidence: ConfidenceScoreSchema,
  source_ref: z.string().min(1),
});

export const ConflictSchema = z.object({
  field: z.string().min(1),
  description: z.string().min(1),
  requires_human_confirmation: z.boolean(),
});

export const GeminiExtractionSchema = z.object({
  triage_urgency: TriageUrgencySchema,
  chief_complaint: GeminiChiefComplaintSchema,
  allergies: z.array(GeminiAllergySchema),
  medications: z.array(GeminiMedicationSchema),
  conflicts: z.array(ConflictSchema),
});

export type GeminiExtraction = z.infer<typeof GeminiExtractionSchema>;

export const VerifiedAllergySchema = z.object({
  substance: z.string().min(1),
  reaction: z.string(),
  status: VerificationStatusSchema,
  confidence: ConfidenceScoreSchema,
  source_ref: z.string().min(1),
});

export const VerifiedMedicationSchema = z.object({
  id: z.string().min(1),
  raw_name: z.string().min(1),
  generic_name: z.string().min(1),
  rxcui: z.string().nullable(),
  dosage: z.string().min(1),
  frequency: z.string().nullable(),
  last_taken: z.string(),
  status: VerificationStatusSchema,
  confidence: ConfidenceScoreSchema,
  source_ref: z.string().min(1),
});

export const InteractionAlertSchema = z.object({
  severity: z.enum(["MODERATE", "HIGH", "CRITICAL"]),
  pair: z.tuple([z.string(), z.string()]),
  mechanism: z.string().min(1),
  verification_source: z.enum([
    "NIH_RXNAV_DETERMINISTIC",
    "LOCAL_FALLBACK_DETERMINISTIC",
    "ALLERGY_CROSSCHECK_DETERMINISTIC",
  ]),
});

export const TriagePacketSchema = z.object({
  packet_id: z.string().min(1),
  triage_urgency: TriageUrgencySchema,
  chief_complaint: GeminiChiefComplaintSchema,
  allergies: z.array(VerifiedAllergySchema),
  medications: z.array(VerifiedMedicationSchema),
  interaction_alerts: z.array(InteractionAlertSchema),
  conflicts: z.array(ConflictSchema),
  requires_signoff: z.boolean(),
});

export type TriagePacket = z.infer<typeof TriagePacketSchema>;
export type VerifiedMedication = z.infer<typeof VerifiedMedicationSchema>;
export type VerifiedAllergy = z.infer<typeof VerifiedAllergySchema>;
export type InteractionAlert = z.infer<typeof InteractionAlertSchema>;
export type ConflictItem = z.infer<typeof ConflictSchema>;
