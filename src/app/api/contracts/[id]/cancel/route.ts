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

    const { data: contract } = await supabase
      .from("contracts")
      .select("id, status")
      .eq("id", id)
      .maybeSingle();

    if (!contract) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }
    if (contract.status === "signed") {
      return NextResponse.json(
        { error: "No se puede cancelar un contrato ya firmado." },
        { status: 400 }
      );
    }

    await supabase
      .from("signing_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("contract_id", id)
      .is("revoked_at", null);

    const { data: updated } = await supabase
      .from("contracts")
      .update({ status: "cancelled" })
      .eq("id", id)
      .select("*")
      .single();

    await supabase.from("contract_status_events").insert({
      contract_id: id,
      from_status: contract.status,
      to_status: "cancelled",
      actor_type: "admin",
      note: "Contrato cancelado y enlaces revocados",
    });

    return NextResponse.json({ contract: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
