import fs from "node:fs";
import path from "node:path";
import { runSafetyGate } from "./safetyGate";
import { GeminiExtractionSchema, type TriagePacket } from "./schemas";

export type SampleKitId = "elderly_fall" | "pediatric_fever";

interface RawKitConfig {
  id: SampleKitId;
  title: string;
  description: string;
  preferred_output_language: string;
  text_notes: string;
  images: Array<{
    id: string;
    file: string;
    mime_type: "image/jpeg" | "image/png" | "image/webp";
    label: string;
  }>;
  audio: {
    file: string;
    mime_type: "audio/wav" | "audio/mpeg" | "audio/mp3" | "audio/webm";
    duration_sec: number;
  };
  offline_extraction: unknown;
}

export interface LoadedSampleKit {
  id: SampleKitId;
  title: string;
  description: string;
  request: {
    images: Array<{
      id: string;
      mime_type: "image/jpeg" | "image/png" | "image/webp";
      base64_data: string;
      label: string;
    }>;
    audio: {
      mime_type: "audio/wav" | "audio/mpeg" | "audio/mp3" | "audio/webm";
      base64_data: string;
      duration_sec: number;
    };
    text_notes: string;
    preferred_output_language: string;
  };
  offline_packet: TriagePacket;
}

const KIT_DIRECTORIES: Record<SampleKitId, string> = {
  elderly_fall: "kit_elderly_fall",
  pediatric_fever: "kit_pediatric_fever",
};

export async function loadSampleKit(kitId: SampleKitId): Promise<LoadedSampleKit> {
  const dirName = KIT_DIRECTORIES[kitId];
  const kitDir = path.join(process.cwd(), "data", "sample_kits", dirName);
  const rawConfig = JSON.parse(
    fs.readFileSync(path.join(kitDir, "kit.json"), "utf8")
  ) as RawKitConfig;

  const images = rawConfig.images.map((img) => {
    const buf = fs.readFileSync(path.join(kitDir, img.file));
    return {
      id: img.id,
      mime_type: img.mime_type,
      base64_data: `data:${img.mime_type};base64,${buf.toString("base64")}`,
      label: img.label,
    };
  });

  const audioBuf = fs.readFileSync(path.join(kitDir, rawConfig.audio.file));
  const extraction = GeminiExtractionSchema.parse(rawConfig.offline_extraction);

  // Run deterministic safetyGate offline (no network dependency) so Sample Kits
  // reliably demonstrate deterministic alerts and signoff locks offline.
  const { packet } = await runSafetyGate(extraction, {
    fetchFn: async () => {
      throw new Error("Offline sample kit mode");
    },
  });

  return {
    id: rawConfig.id,
    title: rawConfig.title,
    description: rawConfig.description,
    request: {
      images,
      audio: {
        mime_type: rawConfig.audio.mime_type,
        base64_data: `data:${rawConfig.audio.mime_type};base64,${audioBuf.toString("base64")}`,
        duration_sec: rawConfig.audio.duration_sec,
      },
      text_notes: rawConfig.text_notes,
      preferred_output_language: rawConfig.preferred_output_language,
    },
    offline_packet: packet,
  };
}
