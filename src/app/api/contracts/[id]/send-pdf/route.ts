import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateContractPdfBuffer } from "@/lib/export/pdf";
import { loadContractForExport, safeFilename } from "@/lib/export/load-contract";
import { sendEmail } from "@/lib/email/resend";

const sendPdfSchema = z.object({
  recipients: z
    .array(z.string().trim().email("Correo electrónico inválido"))
    .min(1, "Agrega al menos un correo destinatario"),
  message: z.string().max(1000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = sendPdfSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Destinatarios inválidos" },
        { status: 400 }
      );
    }

    const loaded = await loadContractForExport(id);
    if (!loaded) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    const { contract, profile, logoBuffer, signatures } = loaded;
    const companyName = profile?.legal_name || "Prismeton";

    const pdfBuffer = await generateContractPdfBuffer({
      contractId: contract.id,
      title: contract.title,
      companyName,
      content: contract.content_json,
      variables: contract.variables_values ?? {},
      pageSize: contract.page_size,
      theme: contract.theme,
      includeLegalNotice: contract.include_legal_notice,
      includeCoverPage: Boolean(contract.optional_sections?.cover_page),
      includeSignatures: contract.optional_sections?.signatures !== false,
      logoBuffer,
      accentColor: profile?.brand_settings?.accentColor,
      documentHash: contract.document_hash,
      signatures,
    });

    const uniqueRecipients = Array.from(
      new Set(parsed.data.recipients.map((e) => e.toLowerCase()))
    );
    const customMsg = parsed.data.message?.trim();

    const sentTo: string[] = [];
    const failed: Array<{ email: string; reason: string }> = [];

    for (const recipient of uniqueRecipients) {
      const res = await sendEmail({
        to: recipient,
        subject: `${companyName} — Documento PDF: ${contract.title}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #171717;">
            <h2>Documento adjunto: ${contract.title}</h2>
            ${
              customMsg
                ? `<p style="white-space: pre-line;">${customMsg.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`
                : `<p><strong>${companyName}</strong> te envía adjunto el documento <strong>${contract.title}</strong> en formato PDF.</p>`
            }
            ${
              contract.document_hash
                ? `<p style="font-size: 12px; color: #525252;">Hash SHA-256: <code>${contract.document_hash}</code></p>`
                : ""
            }
          </div>
        `,
        attachments: [
          {
            filename: safeFilename(contract.title, "pdf"),
            content: pdfBuffer,
          },
        ],
      });

      if (res.sent) {
        sentTo.push(recipient);
      } else {
        failed.push({ email: recipient, reason: res.reason ?? "Error al enviar" });
      }
    }

    if (sentTo.length > 0) {
      const supabase = createAdminClient();
      await supabase.from("contract_status_events").insert({
        contract_id: contract.id,
        from_status: contract.status,
        to_status: contract.status,
        actor_type: "admin",
        note: `PDF enviado individualmente por correo a: ${sentTo.join(", ")}`,
      });
    }

    const emailResult =
      failed.length === 0
        ? { sent: true }
        : {
            sent: false,
            reason:
              sentTo.length === 0
                ? failed[0].reason
                : `Enviado a ${sentTo.join(", ")}. Falló en: ${failed
                    .map((f) => `${f.email} (${f.reason})`)
                    .join("; ")}`,
          };

    return NextResponse.json({ ok: failed.length === 0, emailResult });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Error al enviar el PDF por correo" },
      { status: 500 }
    );
  }
}
