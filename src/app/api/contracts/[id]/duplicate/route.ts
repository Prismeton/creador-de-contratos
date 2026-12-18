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
      .from("contracts")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchError || !source) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    const { data: copy, error: insertError } = await supabase
      .from("contracts")
      .insert({
        title: `${source.title} (Copia)`,
        status: "draft",
        is_archived: false,
        client_id: source.client_id,
        template_id: source.template_id,
        folder_id: source.folder_id ?? null,
        theme: source.theme,
        page_size: source.page_size,
        country: source.country,
        language: source.language,
        include_legal_notice: source.include_legal_notice,
        optional_sections: source.optional_sections,
        content_json: source.content_json,
        variables_values: source.variables_values,
        current_version: 1,
        is_locked: false,
        document_hash: null,
        signed_pdf_path: null,
      })
      .select("*")
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    await supabase.from("contract_status_events").insert({
      contract_id: copy.id,
      from_status: null,
      to_status: "draft",
      actor_type: "admin",
      note: `Duplicado desde "${source.title}"`,
    });

    return NextResponse.json({ contract: copy }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error al duplicar contrato" }, { status: 500 });
  }
}
