import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireAdminWithPassword } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeTipTapDocument } from "@/lib/security/sanitize";
import type { TipTapDocument } from "@/types/database";

const updateTemplateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(500).optional(),
  category: z.string().max(50).optional(),
  country: z.string().max(10).optional(),
  language: z.string().max(10).optional(),
  content_json: z.custom<TipTapDocument>().optional(),
  optional_sections: z.record(z.string(), z.boolean()).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateTemplateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const updates: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.content_json) {
      updates.content_json = sanitizeTipTapDocument(parsed.data.content_json);
    }

    const { data, error } = await supabase
      .from("templates")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ template: data });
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
    const pwCheck = await requireAdminWithPassword(request);
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.error }, { status: pwCheck.status });
    }
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { data: existing } = await supabase
      .from("templates")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Plantilla no encontrada" }, { status: 404 });
    }

    const { error } = await supabase.from("templates").delete().eq("id", id);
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
