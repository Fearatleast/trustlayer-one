import { NextResponse } from "next/server";
import { runTrustLayerInvestigation } from "@/lib/agent";
import { investigateRequestSchema } from "@/lib/schemas";
import { handleApiError, readJsonBody } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    if (body === undefined) {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const parsed = investigateRequestSchema.parse(body);
    const result = await runTrustLayerInvestigation({
      raw_message: parsed.raw_message,
      submitted_url: parsed.submitted_url || undefined,
    });

    return NextResponse.json(
      {
        investigation: result.investigation,
        approval: result.approval,
        tool_trace: result.tool_trace,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Agent investigation failed");
  }
}
