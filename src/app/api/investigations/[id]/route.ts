import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { uuidSchema } from "@/lib/schemas";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = uuidSchema.parse(rawId);
    const supabase = getSupabaseClient();

    const { data: investigation, error: invError } = await supabase
      .from("investigations")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (invError) {
      return NextResponse.json({ error: invError.message }, { status: 500 });
    }

    if (!investigation) {
      return NextResponse.json(
        { error: "Investigation not found" },
        { status: 404 }
      );
    }

    const { data: approval, error: appError } = await supabase
      .from("approvals")
      .select("*")
      .eq("investigation_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (appError) {
      return NextResponse.json({ error: appError.message }, { status: 500 });
    }

    return NextResponse.json({
      investigation,
      approval: approval ?? null,
    });
  } catch (error) {
    return handleApiError(error, "Failed to fetch investigation details");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = uuidSchema.parse(rawId);
    const supabase = getSupabaseClient();

    const { data: deleted, error: deleteError } = await supabase
      .from("investigations")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    if (!deleted) {
      return NextResponse.json(
        { error: "Investigation not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    return handleApiError(error, "Failed to delete investigation");
  }
}
