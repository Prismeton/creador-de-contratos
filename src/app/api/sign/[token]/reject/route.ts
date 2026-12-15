import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sha256Hex } from "@/lib/security/hash";
import { validateSigningLinkRecord } from "@/lib/security/audit";

const rejectSchema = z.object({
  reason: z.string().max(500).default(""),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const tokenHash = sha256Hex(token);
    const supabase = createAdminClient();

    const { data: link } = await supabase
      .from("signing_links")
      .select("*")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    const validation = validateSigningLinkRecord(link);
    if (!validation.valid || !link) {
      return NextResponse.json(
        { error: "El enlace de firma no es válido o ha expirado." },
        { status: 410 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = rejectSchema.safeParse(body);
    const reason = parsed.success ? parsed.data.reason : "";

    const { data: contract } = await supabase
      .from("contracts")
      .select("id, status")
      .eq("id", link.contract_id)
      .maybeSingle();

    if (!contract || !["sent", "viewed"].includes(contract.status)) {
      return NextResponse.json(
        { error: "El contrato no puede rechazarse en su estado actual." },
        { status: 409 }
      );
    }

    await supabase
      .from("signing_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", link.id);

    await supabase
      .from("contracts")
      .update({ status: "rejected" })
      .eq("id", contract.id);

    await supabase.from("contract_status_events").insert({
      contract_id: contract.id,
      from_status: contract.status,
      to_status: "rejected",
      actor_type: "client",
      note: reason ? `Rechazado por cliente: ${reason}` : "Rechazado por cliente",
    });

    return NextResponse.json({ ok: true, status: "rejected" });
  } catch {
    return NextResponse.json({ error: "Error al rechazar el contrato" }, { status: 500 });
  }
}
