import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sha256Hex, computeContractHash } from "@/lib/security/hash";
import {
  decodeAndValidateSignatureDataUrl,
  extractRequestAudit,
} from "@/lib/security/audit";

const actionSchema = z.object({
  action: z.enum(["approve", "reject"]),
  signatureDataUrl: z.string().optional(),
  signerName: z.string().max(200).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const tokenHash = sha256Hex(token);
    const supabase = createAdminClient();

    const { data: reqRow } = await supabase
      .from("contract_deletion_requests")
      .select(
        "id, contract_id, batch_id, signer_name, signer_email, status, reason, approved_at, created_at, contract:contracts(id, title, status, document_hash)"
      )
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!reqRow) {
      return NextResponse.json(
        { error: "Enlace de solicitud inválido o documento ya eliminado." },
        { status: 404 }
      );
    }

    const { data: batchRows } = await supabase
      .from("contract_deletion_requests")
      .select("id, signer_name, signer_email, status")
      .eq("batch_id", reqRow.batch_id);

    const { data: profile } = await supabase
      .from("company_profile")
      .select("legal_name")
      .limit(1)
      .maybeSingle();

    return NextResponse.json({
      request: reqRow,
      companyName: profile?.legal_name || "Prismeton",
      batch: batchRows ?? [],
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
    const body = await request.json().catch(() => ({}));
    const parsed = actionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const tokenHash = sha256Hex(token);
    const supabase = createAdminClient();

    const { data: reqRow } = await supabase
      .from("contract_deletion_requests")
      .select("*")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!reqRow) {
      return NextResponse.json(
        { error: "Enlace inválido o el documento ya fue eliminado." },
        { status: 404 }
      );
    }

    if (reqRow.status !== "pending") {
      return NextResponse.json(
        { error: "Esta solicitud ya fue respondida anteriormente." },
        { status: 409 }
      );
    }

    const { data: contract } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", reqRow.contract_id)
      .maybeSingle();

    if (!contract) {
      return NextResponse.json(
        { error: "El documento ya fue eliminado." },
        { status: 404 }
      );
    }

    if (parsed.data.action === "reject") {
      await supabase
        .from("contract_deletion_requests")
        .update({ status: "rejected" })
        .eq("id", reqRow.id);

      await supabase.from("contract_status_events").insert({
        contract_id: contract.id,
        from_status: contract.status,
        to_status: "deletion_rejected",
        actor_type: "client",
        note: `${reqRow.signer_name || reqRow.signer_email} rechazó la eliminación del documento.`,
      });

      return NextResponse.json({ status: "rejected", deleted: false });
    }

    // action === "approve" -> requiere firma electrónica
    if (!parsed.data.signatureDataUrl) {
      return NextResponse.json(
        { error: "Debes plasmar tu firma electrónica para aprobar la eliminación." },
        { status: 400 }
      );
    }

    const check = decodeAndValidateSignatureDataUrl(parsed.data.signatureDataUrl);
    if (!check.valid || !check.buffer || !check.mime) {
      return NextResponse.json(
        { error: check.error ?? "Firma inválida" },
        { status: 400 }
      );
    }

    const ext = check.mime === "image/png" ? "png" : check.mime === "image/webp" ? "webp" : "jpg";
    const sigPath = `${contract.id}/delete-approval-${Date.now()}.${ext}`;
    await supabase.storage
      .from("signatures")
      .upload(sigPath, check.buffer, { contentType: check.mime, upsert: true });

    const audit = extractRequestAudit(request);
    const docHash =
      contract.document_hash ||
      computeContractHash({
        title: contract.title,
        content_json: contract.content_json,
        variables_values: contract.variables_values ?? {},
        optional_sections: contract.optional_sections,
      });

    await supabase
      .from("contract_deletion_requests")
      .update({
        status: "approved",
        signer_name: parsed.data.signerName?.trim() || reqRow.signer_name,
        signature_image_path: sigPath,
        document_hash_sha256: docHash,
        ip_address: audit.ipAddress,
        user_agent: audit.userAgent,
        approved_at: new Date().toISOString(),
      })
      .eq("id", reqRow.id);

    const { data: batchRows } = await supabase
      .from("contract_deletion_requests")
      .select("id, status, signature_image_path")
      .eq("batch_id", reqRow.batch_id);

    const allApproved = (batchRows ?? []).length > 0 && (batchRows ?? []).every((r) => r.status === "approved");
    const pendingCount = (batchRows ?? []).filter((r) => r.status === "pending").length;

    if (allApproved) {
      // Limpieza best-effort de archivos en Storage
      if (contract.signed_pdf_path) {
        await supabase.storage
          .from("signed-contracts")
          .remove([contract.signed_pdf_path])
          .catch(() => null);
      }
      const { data: contractSigs } = await supabase
        .from("contract_signatures")
        .select("signature_image_path")
        .eq("contract_id", contract.id);

      const sigPaths = [
        ...(contractSigs ?? []).map((s) => s.signature_image_path),
        ...(batchRows ?? []).map((r) => r.signature_image_path),
      ].filter((p): p is string => Boolean(p));

      if (sigPaths.length > 0) {
        await supabase.storage.from("signatures").remove(sigPaths).catch(() => null);
      }

      await supabase.from("contracts").delete().eq("id", contract.id);
      return NextResponse.json({ status: "approved", deleted: true, pendingCount: 0 });
    }

    await supabase.from("contract_status_events").insert({
      contract_id: contract.id,
      from_status: contract.status,
      to_status: "deletion_approved_partial",
      actor_type: "client",
      note: `${reqRow.signer_name || reqRow.signer_email} firmó y aprobó la eliminación. Faltan ${pendingCount} aprobación(es).`,
    });

    return NextResponse.json({ status: "approved", deleted: false, pendingCount });
  } catch {
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
