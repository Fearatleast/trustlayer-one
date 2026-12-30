import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { uuidSchema, type ApprovalRow } from "@/lib/schemas";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = uuidSchema.parse(rawId);
    const supabase = getSupabaseClient();

    const decidedAt = new Date().toISOString();

    // Atomic double-execution guard: update ONLY if id matches AND status = 'pending'
    const { data: updatedApproval, error: approveError } = await supabase
      .from("approvals")
      .update({
        status: "approved",
        decided_at: decidedAt,
      })
      .eq("id", id)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (approveError) {
      return NextResponse.json({ error: approveError.message }, { status: 500 });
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

    // Update linked investigation status to approval.proposed_status
    const { data: updatedInvestigation, error: invError } = await supabase
      .from("investigations")
      .update({ status: approval.proposed_status })
      .eq("id", approval.investigation_id)
      .select("*")
      .single();

    if (invError) {
      // Revert claim so approval is not stuck approved without matching investigation state
      await supabase
        .from("approvals")
        .update({ status: "pending", decided_at: null })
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
        decision: `APPROVED:${approval.proposed_status}`,
        notes: approval.recommended_action,
      })
      .select("*")
      .single();

    if (auditError) {
      await supabase
        .from("approvals")
        .update({ status: "pending", decided_at: null })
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
    return handleApiError(error, "Failed to approve incident action");
  }
}
