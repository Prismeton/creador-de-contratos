import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string; versionId: string }> }
) {
  try {
    await requireAdmin();
    const { id, versionId } = await context.params;
    const supabase = createAdminClient();

    const { data: contract } = await supabase
      .from("contracts")
      .select("id, is_locked")
      .eq("id", id)
      .maybeSingle();

    if (!contract) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }
    if (contract.is_locked) {
      return NextResponse.json(
        { error: "No se puede restaurar una versión sobre un contrato bloqueado." },
        { status: 403 }
      );
    }

    const { data: version } = await supabase
      .from("contract_versions")
      .select("*")
      .eq("id", versionId)
      .eq("contract_id", id)
      .maybeSingle();

    if (!version) {
      return NextResponse.json({ error: "Versión no encontrada" }, { status: 404 });
    }

    const { data: updated, error } = await supabase
      .from("contracts")
      .update({
        title: version.title,
        content_json: version.content_json,
        variables_values: version.variables_values,
        optional_sections: version.optional_sections,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ contract: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
