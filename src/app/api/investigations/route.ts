import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { investigationStatusSchema, riskLevelSchema } from "@/lib/schemas";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const riskParam = searchParams.get("risk_level");

    let query = getSupabaseClient()
      .from("investigations")
      .select("*")
      .order("created_at", { ascending: false });

    if (statusParam) {
      const status = investigationStatusSchema.parse(statusParam);
      query = query.eq("status", status);
    }

    if (riskParam) {
      const riskLevel = riskLevelSchema.parse(riskParam);
      query = query.eq("risk_level", riskLevel);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (error) {
    return handleApiError(error, "Failed to fetch investigations");
  }
}
