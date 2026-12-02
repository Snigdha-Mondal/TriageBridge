import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      fallback_rules_loaded: false,
    },
    { status: 200 }
  );
}
