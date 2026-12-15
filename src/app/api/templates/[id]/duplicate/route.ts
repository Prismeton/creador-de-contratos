import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { data: source, error: fetchError } = await supabase
      .from("templates")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchError || !source) {
      return NextResponse.json({ error: "Plantilla no encontrada" }, { status: 404 });
    }

    const { data: copy, error: insertError } = await supabase
      .from("templates")
      .insert({
        name: `${source.name} (Copia)`,
        description: source.description,
        category: source.category,
        country: source.country,
        language: source.language,
        content_json: source.content_json,
        optional_sections: source.optional_sections,
        is_system: false,
      })
      .select("*")
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({ template: copy }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
