import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeContractHash, sha256Hex } from "@/lib/security/hash";
import {
  decodeAndValidateSignatureDataUrl,
  extractRequestAudit,
  validateSigningLinkRecord,
} from "@/lib/security/audit";
import { sendEmail } from "@/lib/email/resend";

const clientSignSchema = z.object({
  signerName: z.string().min(2, "Ingresa tu nombre completo").max(200),
  consentAccepted: z.literal(true, {
    error: "Debes aceptar el consentimiento para firmar electrónicamente.",
  }),
  consentText: z.string().min(10).max(500),
  signatureType: z.enum(["drawn", "typed", "uploaded"]),
  signatureDataUrl: z.string().min(20),
  typedFont: z.string().max(100).optional(),
  signerTimezone: z.string().max(100).default("UTC"),
});

export async function GET(
  _request: Request,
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
    if (!validation.valid) {
      if (validation.reason === "EXPIRED" && link) {
        await supabase
          .from("contracts")
          .update({ status: "expired" })
          .eq("id", link.contract_id)
          .in("status", ["sent", "viewed"]);
      }
      return NextResponse.json(
        {
          error:
            validation.reason === "EXPIRED"
              ? "Este enlace de firma ha expirado."
              : validation.reason === "REVOKED"
              ? "Este enlace de firma fue revocado."
              : "Enlace de firma no válido.",
          reason: validation.reason,
        },
        { status: validation.reason === "NOT_FOUND" ? 404 : 410 }
      );
    }

    const { data: contract } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", link.contract_id)
      .maybeSingle();

    if (!contract) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    // Si estaba en 'sent', pasar a 'viewed'
    if (contract.status === "sent") {
      await supabase
        .from("contracts")
        .update({ status: "viewed" })
        .eq("id", contract.id);

      await supabase
        .from("signing_links")
        .update({ last_viewed_at: new Date().toISOString() })
        .eq("id", link.id);

      await supabase.from("contract_status_events").insert({
        contract_id: contract.id,
        from_status: "sent",
        to_status: "viewed",
        actor_type: "client",
        note: `Documento abierto por ${link.recipient_email}`,
      });
      contract.status = "viewed";
    } else {
      await supabase
        .from("signing_links")
        .update({ last_viewed_at: new Date().toISOString() })
        .eq("id", link.id);
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("legal_name, logo_path, brand_settings")
      .limit(1)
      .maybeSingle();

    let logoUrl: string | null = null;
    if (profile?.logo_path) {
      const { data: signed } = await supabase.storage
        .from("company-assets")
        .createSignedUrl(profile.logo_path, 3600);
      logoUrl = signed?.signedUrl ?? null;
    }

    return NextResponse.json({
      contract: {
        id: contract.id,
        title: contract.title,
        status: contract.status,
        theme: contract.theme,
        page_size: contract.page_size,
        include_legal_notice: contract.include_legal_notice,
        optional_sections: contract.optional_sections,
        content_json: contract.content_json,
        variables_values: contract.variables_values,
      },
      companyName: profile?.legal_name || "Prismeton",
      brandSettings: profile?.brand_settings ?? null,
      logoUrl,
      recipientEmail: link.recipient_email,
      expiresAt: link.expires_at,
    });
  } catch {
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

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

    const { data: contract } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", link.contract_id)
      .maybeSingle();

    if (!contract) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }
    if (!["sent", "viewed"].includes(contract.status)) {
      return NextResponse.json(
        { error: "Este contrato ya no admite firma en su estado actual." },
        { status: 409 }
      );
    }

    const body = await request.json();
    const parsed = clientSignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de firma inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const imgCheck = decodeAndValidateSignatureDataUrl(parsed.data.signatureDataUrl);
    if (!imgCheck.valid || !imgCheck.buffer || !imgCheck.mime) {
      return NextResponse.json(
        { error: imgCheck.error ?? "Imagen de firma inválida" },
        { status: 400 }
      );
    }

    const ext = imgCheck.mime === "image/png" ? "png" : imgCheck.mime === "image/webp" ? "webp" : "jpg";
    const sigPath = `${contract.id}/client-${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("signatures")
      .upload(sigPath, imgCheck.buffer, { contentType: imgCheck.mime, upsert: true });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const documentHash = computeContractHash({
      title: contract.title,
      content_json: contract.content_json,
      variables_values: contract.variables_values ?? {},
      optional_sections: contract.optional_sections,
    });

    const audit = extractRequestAudit(request);
    const signedAtUtc = new Date().toISOString();

    const { error: sigInsertErr } = await supabase.from("contract_signatures").insert({
      contract_id: contract.id,
      signing_link_id: link.id,
      signer_role: "client",
      signer_name: parsed.data.signerName.trim(),
      signer_email: link.recipient_email,
      signature_type: parsed.data.signatureType,
      signature_image_path: sigPath,
      typed_font: parsed.data.typedFont ?? null,
      consent_accepted: true,
      consent_text: parsed.data.consentText,
      document_hash_sha256: documentHash,
      ip_address: audit.ipAddress,
      user_agent: audit.userAgent,
      device_info: audit.deviceInfo,
      signer_timezone: parsed.data.signerTimezone,
      signed_at_utc: signedAtUtc,
    });

    if (sigInsertErr) {
      return NextResponse.json({ error: sigInsertErr.message }, { status: 500 });
    }

    // Bloquea el contrato y pasa a "Pendiente de mi firma" (client_signed)
    await supabase
      .from("contracts")
      .update({
        status: "client_signed",
        is_locked: true,
        document_hash: documentHash,
      })
      .eq("id", contract.id);

    await supabase.from("contract_status_events").insert({
      contract_id: contract.id,
      from_status: contract.status,
      to_status: "client_signed",
      actor_type: "client",
      note: `Firmado por ${parsed.data.signerName.trim()} (${link.recipient_email}). Hash: ${documentHash.slice(0, 12)}...`,
    });

    // Notificar al administrador por correo
    const { data: profile } = await supabase
      .from("company_profile")
      .select("email, legal_name")
      .limit(1)
      .maybeSingle();

    const adminEmail = process.env.ADMIN_EMAIL?.trim() || profile?.email?.trim();
    if (adminEmail) {
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";
      await sendEmail({
        to: adminEmail,
        subject: `Cliente firmó el contrato: ${contract.title}`,
        html: `
          <div style="font-family: sans-serif; color: #1e293b;">
            <h2>Tu firma está pendiente</h2>
            <p><strong>${parsed.data.signerName.trim()}</strong> (${link.recipient_email}) ha firmado el contrato <strong>${contract.title}</strong>.</p>
            <p>El documento quedó bloqueado y pendiente de tu firma como administrador.</p>
            <p style="margin-top: 20px;">
              <a href="${appUrl}/contracts/${contract.id}" style="background: #2563eb; color: #fff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">
                Firmar desde el Panel
              </a>
            </p>
          </div>
        `,
      });
    }

    return NextResponse.json({
      ok: true,
      status: "client_signed",
      documentHash,
      signedAtUtc,
    });
  } catch {
    return NextResponse.json({ error: "Error al procesar la firma" }, { status: 500 });
  }
}
