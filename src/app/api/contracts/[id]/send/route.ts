import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateSigningToken } from "@/lib/security/hash";
import { sendEmail } from "@/lib/email/resend";
import { getSignatureMode } from "@/lib/documents/folders";

const sendSchema = z.object({
  recipientEmail: z.string().email("Correo de cliente inválido"),
  expirationDays: z.number().int().min(1).max(365).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = sendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: contract } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!contract) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }
    if (contract.status === "signed" || contract.status === "cancelled") {
      return NextResponse.json(
        { error: "No se puede enviar un contrato firmado o cancelado." },
        { status: 400 }
      );
    }
    if (getSignatureMode(contract.variables_values) === "solo") {
      return NextResponse.json(
        {
          error:
            "Este documento está configurado como 'Solo mi firma'. Cámbialo a '2 o más firmas' si deseas enviarlo a otra persona.",
        },
        { status: 400 }
      );
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("legal_name, default_expiration_days")
      .limit(1)
      .maybeSingle();

    const days = parsed.data.expirationDays ?? profile?.default_expiration_days ?? 14;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    // Revocar enlaces previos activos del mismo contrato
    await supabase
      .from("signing_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("contract_id", id)
      .is("revoked_at", null);

    const { rawToken, tokenHash } = generateSigningToken();

    const { error: linkError } = await supabase.from("signing_links").insert({
      contract_id: id,
      token_hash: tokenHash,
      recipient_email: parsed.data.recipientEmail.trim(),
      expires_at: expiresAt,
    });

    if (linkError) {
      return NextResponse.json({ error: linkError.message }, { status: 500 });
    }

    const { data: updatedContract } = await supabase
      .from("contracts")
      .update({ status: "sent" })
      .eq("id", id)
      .select("*")
      .single();

    await supabase.from("contract_status_events").insert({
      contract_id: id,
      from_status: contract.status,
      to_status: "sent",
      actor_type: "admin",
      note: `Enlace enviado a ${parsed.data.recipientEmail.trim()} (expira en ${days} días)`,
    });

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";
    const signingUrl = `${appUrl}/sign/${rawToken}`;
    const companyName = profile?.legal_name || "Prismeton";

    const emailResult = await sendEmail({
      to: parsed.data.recipientEmail.trim(),
      subject: `${companyName} te ha enviado un documento para firma: ${contract.title}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h2>Tienes un documento pendiente de firma</h2>
          <p><strong>${companyName}</strong> te ha enviado el documento <strong>${contract.title}</strong> para su revisión y firma electrónica.</p>
          <p style="margin: 24px 0;">
            <a href="${signingUrl}" style="background: #171717; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Revisar y Firmar Documento
            </a>
          </p>
          <p style="font-size: 12px; color: #64748b;">Este enlace es único, personal y expira el ${new Date(expiresAt).toLocaleDateString("es-ES")}.</p>
        </div>
      `,
    });

    return NextResponse.json({
      signingUrl,
      expiresAt,
      emailResult,
      contract: updatedContract,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error al enviar contrato" }, { status: 500 });
  }
}
