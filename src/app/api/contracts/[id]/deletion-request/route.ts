import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateSigningToken } from "@/lib/security/hash";
import { sendEmail } from "@/lib/email/resend";

const createRequestSchema = z.object({
  reason: z.string().max(500).optional(),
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
      .from("contract_deletion_requests")
      .select("id, batch_id, signer_name, signer_email, status, reason, approved_at, created_at")
      .eq("contract_id", id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ requests: data ?? [] });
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
    const parsed = createRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: contract } = await supabase
      .from("contracts")
      .select("id, title")
      .eq("id", id)
      .maybeSingle();

    if (!contract) {
      return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
    }

    const { data: signatures } = await supabase
      .from("contract_signatures")
      .select("signer_role, signer_name, signer_email")
      .eq("contract_id", id);

    const signersMap = new Map<string, { name: string; email: string }>();
    for (const sig of signatures ?? []) {
      if (sig.signer_role === "client" && sig.signer_email) {
        const key = sig.signer_email.toLowerCase();
        if (!signersMap.has(key)) {
          signersMap.set(key, {
            name: sig.signer_name || sig.signer_email,
            email: sig.signer_email,
          });
        }
      }
    }

    const signers = Array.from(signersMap.values());
    if (signers.length === 0) {
      return NextResponse.json(
        {
          error:
            "Este documento no tiene firmantes externos; puedes eliminarlo directamente.",
        },
        { status: 400 }
      );
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("legal_name")
      .limit(1)
      .maybeSingle();

    const companyName = profile?.legal_name || "Prismeton";
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";
    const batchId = crypto.randomUUID();
    const reason = parsed.data.reason?.trim() || "";

    const results: Array<{
      signerName: string;
      signerEmail: string;
      approvalUrl: string;
      emailSent: boolean;
    }> = [];

    for (const signer of signers) {
      const { rawToken, tokenHash } = generateSigningToken();
      const { error: insertErr } = await supabase
        .from("contract_deletion_requests")
        .insert({
          contract_id: id,
          batch_id: batchId,
          signer_email: signer.email,
          signer_name: signer.name,
          signer_role: "client",
          token_hash: tokenHash,
          status: "pending",
          reason,
        });

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }

      const approvalUrl = `${appUrl}/sign/delete/${rawToken}`;
      const emailResult = await sendEmail({
        to: signer.email,
        subject: `${companyName} solicita tu firma para eliminar: ${contract.title}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
            <h2>Solicitud para eliminar un documento firmado</h2>
            <p><strong>${companyName}</strong> ha solicitado eliminar el documento firmado <strong>${contract.title}</strong>.</p>
            ${reason ? `<p><strong>Motivo:</strong> ${reason}</p>` : ""}
            <p>Como firmante de este documento, se requiere tu aprobación y firma electrónica para proceder con su eliminación definitiva.</p>
            <p style="margin: 24px 0;">
              <a href="${approvalUrl}" style="background: #171717; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
                Revisar y Firmar Solicitud
              </a>
            </p>
            <p style="font-size: 12px; color: #64748b;">Si no estás de acuerdo, puedes rechazar la solicitud desde ese mismo enlace.</p>
          </div>
        `,
      });

      results.push({
        signerName: signer.name,
        signerEmail: signer.email,
        approvalUrl,
        emailSent: Boolean(emailResult?.sent),
      });
    }

    await supabase.from("contract_status_events").insert({
      contract_id: id,
      from_status: null,
      to_status: "deletion_requested",
      actor_type: "admin",
      note: `Solicitud de eliminación enviada a: ${signers.map((s) => s.email).join(", ")}${reason ? ` · Motivo: ${reason}` : ""}`,
    });

    return NextResponse.json({ batchId, results }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
