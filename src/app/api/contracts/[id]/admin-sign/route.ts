import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  decodeAndValidateSignatureDataUrl,
  extractRequestAudit,
} from "@/lib/security/audit";
import { computeContractHash } from "@/lib/security/hash";
import { generateContractPdfBuffer } from "@/lib/export/pdf";
import { loadContractForExport, safeFilename } from "@/lib/export/load-contract";
import { sendEmail } from "@/lib/email/resend";
import { getSignatureMode } from "@/lib/documents/folders";

const adminSignSchema = z.object({
  signerName: z.string().min(2).max(200),
  useDefaultSignature: z.boolean().default(false),
  signatureType: z.enum(["drawn", "typed", "uploaded"]).default("drawn"),
  signatureDataUrl: z.string().optional(),
  typedFont: z.string().max(100).optional(),
  signerTimezone: z.string().max(100).default("UTC"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminUser = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = adminSignSchema.safeParse(body);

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
    const signatureMode = getSignatureMode(contract.variables_values);
    const isSolo = signatureMode === "solo";

    if (isSolo) {
      if (contract.status === "signed" || contract.status === "cancelled") {
        return NextResponse.json(
          { error: "Este documento ya está firmado o cancelado." },
          { status: 409 }
        );
      }
    } else if (contract.status !== "client_signed") {
      return NextResponse.json(
        {
          error:
            "El cliente debe firmar primero antes de que el administrador pueda completar la firma.",
        },
        { status: 409 }
      );
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    let sigBuffer: Buffer | null = null;
    let sigMime: "image/png" | "image/jpeg" | "image/webp" = "image/png";
    let finalType = parsed.data.signatureType;

    if (parsed.data.useDefaultSignature) {
      if (!profile?.default_signature_path) {
        return NextResponse.json(
          { error: "No tienes una firma predeterminada guardada en Perfil y Ajustes." },
          { status: 400 }
        );
      }
      const { data: downloaded } = await supabase.storage
        .from("company-assets")
        .download(profile.default_signature_path);
      if (!downloaded) {
        return NextResponse.json(
          { error: "No se pudo leer tu firma predeterminada." },
          { status: 500 }
        );
      }
      sigBuffer = Buffer.from(await downloaded.arrayBuffer());
      finalType = "uploaded";
    } else if (parsed.data.signatureDataUrl) {
      const check = decodeAndValidateSignatureDataUrl(parsed.data.signatureDataUrl);
      if (!check.valid || !check.buffer || !check.mime) {
        return NextResponse.json(
          { error: check.error ?? "Firma inválida" },
          { status: 400 }
        );
      }
      sigBuffer = check.buffer;
      sigMime = check.mime;
    } else {
      return NextResponse.json(
        { error: "Debes proporcionar una firma o usar tu firma predeterminada." },
        { status: 400 }
      );
    }

    const ext = sigMime === "image/png" ? "png" : sigMime === "image/webp" ? "webp" : "jpg";
    const sigPath = `${contract.id}/admin-${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("signatures")
      .upload(sigPath, sigBuffer, { contentType: sigMime, upsert: true });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const documentHash =
      contract.document_hash ||
      computeContractHash({
        title: contract.title,
        content_json: contract.content_json,
        variables_values: contract.variables_values ?? {},
        optional_sections: contract.optional_sections,
      });

    const audit = extractRequestAudit(request);
    const adminEmail = adminUser.email || profile?.email || "admin@prismeton.com";

    await supabase.from("contract_signatures").insert({
      contract_id: contract.id,
      signing_link_id: null,
      signer_role: "admin",
      signer_name: parsed.data.signerName.trim(),
      signer_email: adminEmail,
      signature_type: finalType,
      signature_image_path: sigPath,
      typed_font: parsed.data.typedFont ?? null,
      consent_accepted: true,
      consent_text: "Firma electrónica del administrador de Prismeton.",
      document_hash_sha256: documentHash,
      ip_address: audit.ipAddress,
      user_agent: audit.userAgent,
      device_info: audit.deviceInfo,
      signer_timezone: parsed.data.signerTimezone,
      signed_at_utc: new Date().toISOString(),
    });

    // Generar PDF final firmado con ambas firmas + Certificado
    const loaded = await loadContractForExport(contract.id);
    let signedPdfPath: string | null = null;
    let pdfBuffer: Buffer | null = null;

    if (loaded) {
      pdfBuffer = await generateContractPdfBuffer({
        contractId: loaded.contract.id,
        title: loaded.contract.title,
        companyName: loaded.profile?.legal_name || "Prismeton",
        content: loaded.contract.content_json,
        variables: loaded.contract.variables_values ?? {},
        pageSize: loaded.contract.page_size,
        theme: loaded.contract.theme,
        includeLegalNotice: loaded.contract.include_legal_notice,
        includeCoverPage: Boolean(loaded.contract.optional_sections?.cover_page),
        includeSignatures: loaded.contract.optional_sections?.signatures !== false,
        logoBuffer: loaded.logoBuffer,
        accentColor: loaded.profile?.brand_settings?.accentColor,
        documentHash,
        signatures: loaded.signatures,
      });

      signedPdfPath = `${contract.id}/signed-${Date.now()}.pdf`;
      await supabase.storage
        .from("signed-contracts")
        .upload(signedPdfPath, pdfBuffer, {
          contentType: "application/pdf",
          upsert: true,
        });
    }

    const { data: updatedContract } = await supabase
      .from("contracts")
      .update({
        status: "signed",
        is_locked: true,
        document_hash: documentHash,
        signed_pdf_path: signedPdfPath,
      })
      .eq("id", contract.id)
      .select("*")
      .single();

    await supabase.from("contract_status_events").insert({
      contract_id: contract.id,
      from_status: contract.status,
      to_status: "signed",
      actor_type: "admin",
      note: isSolo
        ? `Documento firmado únicamente por ${parsed.data.signerName.trim()} (sin envío a terceros). PDF final generado.`
        : `Contrato firmado completamente por ${parsed.data.signerName.trim()}. PDF final generado.`,
    });

    // Enviar PDF final automáticamente solo en documentos de 2+ firmas
    let signerEmail: string | null = null;
    if (!isSolo) {
      const { data: lastLink } = await supabase
        .from("signing_links")
        .select("recipient_email")
        .eq("contract_id", contract.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      signerEmail = lastLink?.recipient_email ?? null;
      const recipients = signerEmail ? [signerEmail] : [];

      if (pdfBuffer && recipients.length > 0) {
        await sendEmail({
          to: recipients,
          subject: `Contrato firmado (completo): ${contract.title}`,
          html: `
            <div style="font-family: sans-serif; color: #1e293b;">
              <h2>Contrato firmado por ambas partes</h2>
              <p>Adjunto encontrarás el PDF final firmado de <strong>${contract.title}</strong>, incluyendo el Certificado de Firma Electrónica.</p>
              <p style="font-size: 12px; color: #64748b;">Hash SHA-256: <code>${documentHash}</code></p>
            </div>
          `,
          attachments: [
            {
              filename: safeFilename(contract.title, "pdf"),
              content: pdfBuffer,
            },
          ],
        });
      }
    }

    return NextResponse.json({
      contract: updatedContract,
      signerEmail,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error al firmar contrato" }, { status: 500 });
  }
}
