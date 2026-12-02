import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { extractWithGemini } from "@/lib/gemini";
import { runSafetyGate } from "@/lib/safetyGate";
import { MAX_PAYLOAD_BYTES, TriageRequestSchema } from "@/lib/schemas";

function logAnonymizedRequest(
  requestId: string,
  status: number,
  latencyMs: number,
  fallbackUsed?: boolean
) {
  console.info(
    JSON.stringify({
      event: "triage_request",
      request_id: requestId,
      status,
      latency_ms: latencyMs,
      ...(typeof fallbackUsed === "boolean"
        ? { fallback_used: fallbackUsed }
        : {}),
    })
  );
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  let requestId = `req_${randomUUID().slice(0, 8)}`;

  try {
    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (Number.isFinite(declaredBytes) && declaredBytes > MAX_PAYLOAD_BYTES) {
        logAnonymizedRequest(requestId, 413, Date.now() - startedAt);
        return NextResponse.json(
          { error: "Payload exceeds 15 MB limit" },
          { status: 413 }
        );
      }
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      logAnonymizedRequest(requestId, 413, Date.now() - startedAt);
      return NextResponse.json(
        { error: "Payload exceeds 15 MB limit" },
        { status: 413 }
      );
    }

    let bodyJson: unknown;
    try {
      bodyJson = JSON.parse(rawBody);
    } catch {
      logAnonymizedRequest(requestId, 400, Date.now() - startedAt);
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const parsedRequest = TriageRequestSchema.safeParse(bodyJson);
    if (!parsedRequest.success) {
      logAnonymizedRequest(requestId, 400, Date.now() - startedAt);
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsedRequest.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 }
      );
    }

    if (parsedRequest.data.request_id) {
      requestId = parsedRequest.data.request_id;
    }

    const extraction = await extractWithGemini(parsedRequest.data);
    const { packet, fallbackUsed } = await runSafetyGate(extraction);

    logAnonymizedRequest(
      requestId,
      200,
      Date.now() - startedAt,
      fallbackUsed
    );
    return NextResponse.json(packet, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      logAnonymizedRequest(requestId, 502, Date.now() - startedAt);
      return NextResponse.json(
        { error: "Extraction output failed schema validation" },
        { status: 502 }
      );
    }

    const message =
      error instanceof Error && error.message.includes("GEMINI_API_KEY")
        ? "Server Gemini API key is not configured"
        : "Failed to process triage intake";
    const status =
      error instanceof Error && error.message.includes("GEMINI_API_KEY")
        ? 503
        : 500;

    logAnonymizedRequest(requestId, status, Date.now() - startedAt);
    return NextResponse.json({ error: message }, { status });
  }
}
