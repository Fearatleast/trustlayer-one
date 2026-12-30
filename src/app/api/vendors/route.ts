import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { createVendorSchema } from "@/lib/schemas";
import { handleApiError, readJsonBody } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await getSupabaseClient()
      .from("vendors")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (error) {
    return handleApiError(error, "Failed to fetch vendors");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    if (body === undefined) {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const parsed = createVendorSchema.parse(body);
    const { data, error } = await getSupabaseClient()
      .from("vendors")
      .insert(parsed)
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: `Vendor "${parsed.name}" already exists.` },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create vendor");
  }
}
