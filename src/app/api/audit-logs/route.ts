import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { uuidSchema } from "@/lib/schemas";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const investigationId = searchParams.get("investigation_id");

    let query = getSupabaseClient()
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false });

    if (investigationId) {
      const validId = uuidSchema.parse(investigationId);
      query = query.eq("investigation_id", validId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (error) {
    return handleApiError(error, "Failed to fetch audit logs");
  }
}
