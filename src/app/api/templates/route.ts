import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeTipTapDocument } from "@/lib/security/sanitize";
import { DEFAULT_TEMPLATES } from "@/lib/templates/default-templates";
import { DEFAULT_OPTIONAL_SECTIONS, type TipTapDocument } from "@/types/database";

const templateSchema = z.object({
  name: z.string().min(1, "El nombre es obligatorio").max(200),
  description: z.string().max(500).default(""),
  category: z.string().max(50).default("general"),
  country: z.string().max(10).default("MX"),
  language: z.string().max(10).default("es"),
  content_json: z.custom<TipTapDocument>(),
  optional_sections: z.record(z.string(), z.boolean()).optional(),
});

async function ensureDefaultTemplatesSeeded() {
  const supabase = createAdminClient();
  const { data: existing } = await supabase
    .from("templates")
    .select("name")
    .eq("is_system", true);

  const existingNames = new Set((existing ?? []).map((t) => t.name));
  const missing = DEFAULT_TEMPLATES.filter((t) => !existingNames.has(t.name));

  if (missing.length > 0) {
    const rows = missing.map((t) => ({
      ...t,
      content_json: sanitizeTipTapDocument(t.content_json),
      is_system: true,
    }));
    await supabase.from("templates").insert(rows);
  }
}

export async function GET() {
  try {
    await requireAdmin();
    await ensureDefaultTemplatesSeeded();

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("templates")
      .select("*")
      .order("is_system", { ascending: false })
      .order("updated_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ templates: data ?? [] });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = templateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("templates")
      .insert({
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        country: parsed.data.country,
        language: parsed.data.language,
        content_json: sanitizeTipTapDocument(parsed.data.content_json),
        optional_sections: parsed.data.optional_sections ?? DEFAULT_OPTIONAL_SECTIONS,
        is_system: false,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ template: data }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
