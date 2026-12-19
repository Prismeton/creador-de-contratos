import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireAdminWithPassword } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeTipTapDocument } from "@/lib/security/sanitize";
import type { TipTapDocument } from "@/types/database";

const updateContractSchema = z.object({
  title: z.string().min(1).max(250).optional(),
  client_id: z.string().uuid().nullable().optional(),
  folder_id: z.string().uuid().nullable().optional(),
  theme: z.enum(["corporate", "modern", "prismeton"]).optional(),
  page_size: z.enum(["A4", "LETTER"]).optional(),
  country: z.string().max(10).optional(),
  language: z.string().max(10).optional(),
  include_legal_notice: z.boolean().optional(),
  is_archived: z.boolean().optional(),
  content_json: z.custom<TipTapDocument>().optional(),
  variables_values: z.record(z.string(), z.string()).optional(),
  optional_sections: z.record(z.string(), z.boolean()).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { data: contract, error } = await supabase
      .from("contracts")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!contract) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    let logoUrl: string | null = null;
    if (profile?.logo_path) {
      const { data: signed } = await supabase.storage
        .from("company-assets")
        .createSignedUrl(profile.logo_path, 3600);
      logoUrl = signed?.signedUrl ?? null;
    }

    return NextResponse.json({ contract, profile, logoUrl });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateContractSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: existing, error: fetchError } = await supabase
      .from("contracts")
      .select("id, is_locked")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    const keys = Object.keys(parsed.data);
    const onlyArchiveChange = keys.length === 1 && keys[0] === "is_archived";

    // Regla de seguridad obligatoria: un contrato firmado/bloqueado no se puede editar
    if (existing.is_locked && !onlyArchiveChange) {
      return NextResponse.json(
        {
          error:
            "Este contrato está bloqueado porque ya cuenta con firma. Crea una nueva versión para modificarlo.",
        },
        { status: 403 }
      );
    }

    const updates: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.content_json) {
      updates.content_json = sanitizeTipTapDocument(parsed.data.content_json);
    }

    const { data: updated, error: updateError } = await supabase
      .from("contracts")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ contract: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { data: existing } = await supabase
      .from("contracts")
      .select("id, is_locked, status, signed_pdf_path")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    const { data: signatures } = await supabase
      .from("contract_signatures")
      .select("signer_role, signer_name, signer_email, signature_image_path")
      .eq("contract_id", id);

    const externalSignersMap = new Map<string, { name: string; email: string }>();
    for (const sig of signatures ?? []) {
      if (sig.signer_role === "client" && sig.signer_email) {
        const key = sig.signer_email.toLowerCase();
        if (!externalSignersMap.has(key)) {
          externalSignersMap.set(key, {
            name: sig.signer_name || sig.signer_email,
            email: sig.signer_email,
          });
        }
      }
    }

    const externalSigners = Array.from(externalSignersMap.values());
    if (externalSigners.length > 0) {
      return NextResponse.json(
        {
          error:
            "Este documento fue firmado por otra persona. Para eliminarlo debes solicitar su aprobación y firma.",
          requiresApproval: true,
          signers: externalSigners,
        },
        { status: 403 }
      );
    }

    const pwCheck = await requireAdminWithPassword(request);
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.error }, { status: pwCheck.status });
    }

    // Limpieza best-effort de archivos en Storage
    if (existing.signed_pdf_path) {
      await supabase.storage
        .from("signed-contracts")
        .remove([existing.signed_pdf_path])
        .catch(() => null);
    }
    const sigPaths = (signatures ?? [])
      .map((s) => s.signature_image_path)
      .filter((p): p is string => Boolean(p));
    if (sigPaths.length > 0) {
      await supabase.storage.from("signatures").remove(sigPaths).catch(() => null);
    }

    const { error } = await supabase.from("contracts").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
