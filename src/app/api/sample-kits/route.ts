import { NextResponse } from "next/server";
import { loadSampleKit, type SampleKitId } from "@/lib/sampleKits";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kitParam = searchParams.get("kit") ?? "elderly_fall";

  if (kitParam !== "elderly_fall" && kitParam !== "pediatric_fever") {
    return NextResponse.json(
      { error: "Unknown sample kit. Use elderly_fall or pediatric_fever." },
      { status: 400 }
    );
  }

  try {
    const kit = await loadSampleKit(kitParam as SampleKitId);
    return NextResponse.json(kit, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to load sample kit assets" },
      { status: 500 }
    );
  }
}
