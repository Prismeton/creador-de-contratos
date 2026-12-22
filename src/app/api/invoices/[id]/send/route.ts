import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateInvoicePdfBuffer } from "@/lib/export/invoice-pdf";
import { safeFilename } from "@/lib/export/load-contract";
import { sendEmail } from "@/lib/email/resend";
import { formatMoney } from "@/lib/invoices/calc";
import type { CompanyProfile, Invoice } from "@/types/database";

const sendInvoiceSchema = z.object({
  to: z.string().email("Ingresa un correo válido"),
  message: z.string().max(1000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = sendInvoiceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Correo inválido" },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: invoice } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!invoice) {
      return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    let logoBuffer: Buffer | null = null;
    if (profile?.logo_path) {
      const { data: downloaded } = await supabase.storage
        .from("company-assets")
        .download(profile.logo_path);
      if (downloaded) {
        logoBuffer = Buffer.from(await downloaded.arrayBuffer());
      }
    }

    const typedInvoice = invoice as Invoice;
    const companyName = profile?.legal_name || "Prismeton";
    const pdfBuffer = await generateInvoicePdfBuffer({
      invoice: typedInvoice,
      profile: (profile as CompanyProfile) ?? null,
      logoBuffer,
    });

    const emailResult = await sendEmail({
      to: parsed.data.to.trim(),
      subject: `Factura ${typedInvoice.invoice_number} — ${companyName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h2>Factura ${typedInvoice.invoice_number}</h2>
          <p><strong>${companyName}</strong> te envía adjunta la factura <strong>${typedInvoice.invoice_number}</strong> por un importe total de <strong>${formatMoney(typedInvoice.total, typedInvoice.currency)}</strong>.</p>
          ${typedInvoice.due_date ? `<p><strong>Fecha de vencimiento:</strong> ${typedInvoice.due_date}</p>` : ""}
          ${parsed.data.message?.trim() ? `<p style="margin-top: 12px;">${parsed.data.message.trim()}</p>` : ""}
          <p style="margin-top: 20px; font-size: 12px; color: #64748b;">Encontrarás el PDF detallado adjunto a este correo.</p>
        </div>
      `,
      attachments: [
        {
          filename: safeFilename(`Factura-${typedInvoice.invoice_number}`, "pdf"),
          content: pdfBuffer,
        },
      ],
    });

    let updatedInvoice = invoice;
    if (emailResult.sent && invoice.status === "draft") {
      const { data: patched } = await supabase
        .from("invoices")
        .update({ status: "sent" })
        .eq("id", id)
        .select("*")
        .single();
      if (patched) updatedInvoice = patched;
    }

    return NextResponse.json({ emailResult, invoice: updatedInvoice });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Error al enviar la factura" },
      { status: 500 }
    );
  }
}
