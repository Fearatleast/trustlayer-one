import { type Content, type Part, GoogleGenAI } from "@google/genai";
import { EnvConfigError, getSupabaseClient } from "./supabase";
import type {
  ApprovalRow,
  InvestigationRow,
  ToolTraceItem,
} from "./schemas";
import {
  TRUSTLAYER_TOOL_DECLARATIONS,
  executeCheckUrlReputation,
  executeCheckVendorRecord,
  executeExtractRequestData,
  executeProposeIncidentAction,
  type InvestigationSession,
} from "./tools";

const SYSTEM_INSTRUCTION = `You are TrustLayer One ("Verify Before You Trust"), an AI-powered digital trust & fraud investigation agent for Indonesian SMEs (UMKM), serving **Kedai Kopi Nusantara**.

MANDATORY TOOL WORKFLOW — execute ALL 4 tools in order for every investigation:
1. Call \`extract_request_data\` to structure vendor_name, invoice_number, amount_idr, requested_account_number, requested_account_name, url, urgency_detected, and urgency_phrases.
   - Flag \`urgency_detected = true\` if the message contains unusual time-pressure/urgency phrases (e.g., "segera", "sekarang juga", "hari ini sebelum jam", "pengiriman ditahan", "urgent", "ASAP").
2. Call \`check_vendor_record\` using the extracted vendor_name, requested_account_number, and requested_account_name.
3. Call \`check_url_reputation\` using the extracted url (if any) and the matched vendor's official_domain (if registered).
4. Call \`propose_incident_action\` with a concise, factual \`reasoning_summary\`, practical \`recommended_action\`, and \`proposed_status\`:
   - HIGH risk (account mismatch, individual name mismatch, http://, .xyz, urgency): \`BLOCKED_FRAUD\`.
   - MEDIUM / unregistered vendor (label as **Unverified**, NOT automatically Fraud): \`HOLD_VERIFICATION\`.
   - LOW risk (matched vendor & bank account, no risk flags): \`CLEARED_SAFE\`.

SAFETY & HITL RULES:
- You are STRICTLY FORBIDDEN from inventing your own numeric risk score; the backend computes it deterministically.
- You are STRICTLY FORBIDDEN from mutating vendor records or approving/blocking payments directly. Every decision waits for human approval in the \`approvals\` table.
- Explicitly distinguish between **Mismatched / Fraud indicators** and **Unverified (unregistered vendor)**.
- Keep summaries clear, concise, and factual in Indonesian (matching the SME admin context).`;

export interface InvestigateResult {
  investigation: InvestigationRow;
  approval: ApprovalRow;
  tool_trace: ToolTraceItem[];
  agent_summary: string;
}

const MAX_TOOL_ITERATIONS = 8;
const TRANSIENT_RETRY_DELAYS_MS = [1200, 2500];

function isTransientGeminiError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : String(error ?? "");
  return (
    message.includes("503") ||
    message.includes("UNAVAILABLE") ||
    message.includes("429") ||
    message.includes("RESOURCE_EXHAUSTED")
  );
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI["models"]["generateContent"]>[0]
) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= TRANSIENT_RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (error) {
      lastError = error;
      if (
        !isTransientGeminiError(error) ||
        attempt === TRANSIENT_RETRY_DELAYS_MS.length
      ) {
        throw error;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, TRANSIENT_RETRY_DELAYS_MS[attempt])
      );
    }
  }
  throw lastError;
}

export async function runTrustLayerInvestigation(input: {
  raw_message: string;
  submitted_url?: string;
}): Promise<InvestigateResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new EnvConfigError(
      "Missing GEMINI_API_KEY. Set GEMINI_API_KEY in .env.local to run /api/agent/investigate."
    );
  }

  // Lazy Gemini initialization so `npm run build` succeeds without env vars
  const ai = new GoogleGenAI({ apiKey });

  const session: InvestigationSession = {
    rawMessage: input.raw_message,
    submittedUrl: input.submitted_url?.trim() || null,
    extracted: null,
    vendorCheck: null,
    urlCheck: null,
    toolTrace: [],
    investigation: null,
    approval: null,
  };

  const userPrompt = session.submittedUrl
    ? `Investigate the following incoming payment/invoice message:\n\n"""\n${session.rawMessage}\n"""\n\nSubmitted URL: ${session.submittedUrl}`
    : `Investigate the following incoming payment/invoice message:\n\n"""\n${session.rawMessage}\n"""`;

  const contents: Content[] = [
    {
      role: "user",
      parts: [{ text: userPrompt }],
    },
  ];

  let finalSummary = "";

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration++) {
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const response = await generateWithRetry(ai, {
      model,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: TRUSTLAYER_TOOL_DECLARATIONS }],
      },
    });

    const functionCalls = response.functionCalls ?? [];
    if (functionCalls.length === 0) {
      finalSummary = response.text?.trim() ?? "";
      break;
    }

    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    }

    const responseParts: Part[] = [];

    for (const call of functionCalls) {
      const toolName = call.name ?? "unknown";
      const toolInputs = (call.args ?? {}) as Record<string, unknown>;
      const startedAt = Date.now();
      let toolOutputs: Record<string, unknown>;
      let traceStatus: ToolTraceItem["status"] = "completed";

      try {
        switch (toolName) {
          case "extract_request_data": {
            const res = executeExtractRequestData(session, toolInputs);
            toolOutputs = res as unknown as Record<string, unknown>;
            break;
          }
          case "check_vendor_record": {
            const res = await executeCheckVendorRecord(session, toolInputs);
            toolOutputs = res as unknown as Record<string, unknown>;
            break;
          }
          case "check_url_reputation": {
            const res = executeCheckUrlReputation(session, toolInputs);
            toolOutputs = res as unknown as Record<string, unknown>;
            break;
          }
          case "propose_incident_action": {
            const res = await executeProposeIncidentAction(session, toolInputs);
            traceStatus = "pending_approval";
            toolOutputs = {
              investigation_id: res.investigation.id,
              approval_id: res.approval.id,
              risk_score: res.risk_score,
              risk_level: res.risk_level,
              proposed_status: res.approval.proposed_status,
              status: "PENDING_REVIEW",
            };
            break;
          }
          default: {
            traceStatus = "error";
            toolOutputs = { error: `Unknown tool: ${toolName}` };
            break;
          }
        }
      } catch (err) {
        traceStatus = "error";
        toolOutputs = {
          error: err instanceof Error ? err.message : "Tool execution failed",
        };
      }

      session.toolTrace.push({
        tool_name: toolName,
        inputs: toolInputs,
        outputs: toolOutputs,
        duration_ms: Date.now() - startedAt,
        status: traceStatus,
        timestamp: new Date().toISOString(),
      });

      responseParts.push({
        functionResponse: {
          name: toolName,
          response: toolOutputs,
        },
      });
    }

    contents.push({
      role: "user",
      parts: responseParts,
    });
  }

  // Fallback safeguard: ensure `propose_incident_action` is always executed if the
  // model returned text without finalizing the HITL record.
  if (!session.investigation || !session.approval) {
    const startedAt = Date.now();
    const fallbackStatus = session.vendorCheck?.vendor_registered
      ? session.vendorCheck.bank_account_status === "Mismatched" ||
        session.vendorCheck.account_name_status === "Mismatched"
        ? "BLOCKED_FRAUD"
        : "CLEARED_SAFE"
      : "HOLD_VERIFICATION";

    const fallbackResult = await executeProposeIncidentAction(session, {
      reasoning_summary:
        finalSummary ||
        session.vendorCheck?.summary ||
        "Investigasi diselesaikan dan menunggu tinjauan admin UMKM.",
      recommended_action:
        fallbackStatus === "BLOCKED_FRAUD"
          ? "Tahan pembayaran dan konfirmasi langsung melalui nomor resmi vendor."
          : fallbackStatus === "HOLD_VERIFICATION"
            ? "Verifikasi identitas dan rekening vendor secara manual sebelum membayar."
            : "Seluruh pemeriksaan dasar cocok. Tetap lakukan pengecekan akhir sebelum transfer.",
      proposed_status: fallbackStatus,
    });

    session.toolTrace.push({
      tool_name: "propose_incident_action",
      inputs: { fallback: true, proposed_status: fallbackStatus },
      outputs: {
        investigation_id: fallbackResult.investigation.id,
        approval_id: fallbackResult.approval.id,
        risk_score: fallbackResult.risk_score,
        risk_level: fallbackResult.risk_level,
      },
      duration_ms: Date.now() - startedAt,
      status: "pending_approval",
      timestamp: new Date().toISOString(),
    });
  }

  // Persist complete tool_trace (including propose_incident_action entry)
  const supabase = getSupabaseClient();
  const { data: updatedInv } = await supabase
    .from("investigations")
    .update({ tool_trace: session.toolTrace })
    .eq("id", session.investigation!.id)
    .select("*")
    .maybeSingle();

  const finalInvestigation =
    (updatedInv as InvestigationRow | null) ?? session.investigation!;

  return {
    investigation: finalInvestigation,
    approval: session.approval!,
    tool_trace: session.toolTrace,
    agent_summary: finalSummary || session.approval!.reasoning_summary,
  };
}
