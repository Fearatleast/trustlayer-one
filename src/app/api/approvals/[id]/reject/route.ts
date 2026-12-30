import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  rejectApprovalSchema,
  uuidSchema,
  type ApprovalRow,
} from "@/lib/schemas";
import { handleApiError, readJsonBody } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = uuidSchema.parse(rawId);

    const body = await readJsonBody(request);
    const parsed = rejectApprovalSchema.parse(body ?? {});
    const rejectionReason = parsed.reason?.trim() || null;

    const supabase = getSupabaseClient();
    const decidedAt = new Date().toISOString();

    // Atomic double-execution guard: update ONLY if id matches AND status = 'pending'
    const { data: updatedApproval, error: rejectError } = await supabase
      .from("approvals")
      .update({
        status: "rejected",
        rejection_reason: rejectionReason,
        decided_at: decidedAt,
      })
      .eq("id", id)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (rejectError) {
      return NextResponse.json({ error: rejectError.message }, { status: 500 });
    }

    if (!updatedApproval) {
      // Distinguish missing approval (404) from already-processed approval (409)
      const { data: existing, error: lookupError } = await supabase
        .from("approvals")
        .select("id, status")
        .eq("id", id)
        .maybeSingle();

      if (lookupError) {
        return NextResponse.json({ error: lookupError.message }, { status: 500 });
      }
      if (!existing) {
        return NextResponse.json({ error: "Approval not found" }, { status: 404 });
      }
      return NextResponse.json(
        { error: "Approval already processed" },
        { status: 409 }
      );
    }

    const approval = updatedApproval as ApprovalRow;

    // Mark investigation as DISMISSED
    const { data: updatedInvestigation, error: invError } = await supabase
      .from("investigations")
      .update({ status: "DISMISSED" })
      .eq("id", approval.investigation_id)
      .select("*")
      .single();

    if (invError) {
      await supabase
        .from("approvals")
        .update({ status: "pending", rejection_reason: null, decided_at: null })
        .eq("id", approval.id);
      return NextResponse.json({ error: invError.message }, { status: 500 });
    }

    // Write permanent audit log entry
    const { data: auditLog, error: auditError } = await supabase
      .from("audit_logs")
      .insert({
        investigation_id: approval.investigation_id,
        approval_id: approval.id,
        actor: "Admin UMKM (Demo)",
        decision: "REJECTED:DISMISSED",
        notes: rejectionReason ?? "Rejected by SME admin during HITL review.",
      })
      .select("*")
      .single();

    if (auditError) {
      await supabase
        .from("approvals")
        .update({ status: "pending", rejection_reason: null, decided_at: null })
        .eq("id", approval.id);
      await supabase
        .from("investigations")
        .update({ status: "PENDING_REVIEW" })
        .eq("id", approval.investigation_id);
      return NextResponse.json({ error: auditError.message }, { status: 500 });
    }

    return NextResponse.json({
      approval,
      investigation: updatedInvestigation,
      audit_log: auditLog,
    });
  } catch (error) {
    return handleApiError(error, "Failed to reject incident action");
  }
}
