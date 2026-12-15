import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const createVersionSchema = z.object({
  change_summary: z.string().max(300).default("Punto de control manual"),
  unlock_as_new_version: z.boolean().default(false),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from("contract_versions")
      .select("*")
      .eq("contract_id", id)
      .order("version_number", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ versions: data ?? [] });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = createVersionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: contract, error: fetchError } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchError || !contract) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    const { data: maxRow } = await supabase
      .from("contract_versions")
      .select("version_number")
      .eq("contract_id", id)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextSnapshotNumber = Math.max(
      contract.current_version,
      (maxRow?.version_number ?? 0) + 1
    );

    const { data: version, error: insertError } = await supabase
      .from("contract_versions")
      .insert({
        contract_id: id,
        version_number: nextSnapshotNumber,
        title: contract.title,
        content_json: contract.content_json,
        variables_values: contract.variables_values,
        optional_sections: contract.optional_sections,
        change_summary: parsed.data.change_summary,
      })
      .select("*")
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    const nextContractVersion = nextSnapshotNumber + 1;
    const contractUpdates: Record<string, unknown> = {
      current_version: nextContractVersion,
    };

    if (parsed.data.unlock_as_new_version && contract.is_locked) {
      contractUpdates.is_locked = false;
      contractUpdates.status = "draft";
      contractUpdates.document_hash = null;
      contractUpdates.signed_pdf_path = null;

      await supabase.from("contract_status_events").insert({
        contract_id: id,
        from_status: contract.status,
        to_status: "draft",
        actor_type: "admin",
        note: `Nueva versión v${nextContractVersion} creada desde contrato bloqueado; requiere nueva firma.`,
      });
    }

    const { data: updatedContract } = await supabase
      .from("contracts")
      .update(contractUpdates)
      .eq("id", id)
      .select("*")
      .single();

    return NextResponse.json(
      { version, contract: updatedContract },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
