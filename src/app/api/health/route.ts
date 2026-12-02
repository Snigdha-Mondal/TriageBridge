import { NextResponse } from "next/server";
import { isFallbackRulesLoaded } from "@/lib/rxnav";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      fallback_rules_loaded: isFallbackRulesLoaded(),
    },
    { status: 200 }
  );
}
