import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const createFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre de la carpeta es obligatorio")
    .max(60, "El nombre no puede superar los 60 caracteres"),
});

export async function GET() {
  try {
    await requireAdmin();
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from("folders")
      .select("id, name, created_at, updated_at")
      .order("name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ folders: data ?? [] });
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
    const body = await request.json().catch(() => ({}));
    const parsed = createFolderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Nombre inválido" },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { name } = parsed.data;

    const { data: existing } = await supabase
      .from("folders")
      .select("id, name, created_at, updated_at")
      .ilike("name", name)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ folder: existing }, { status: 200 });
    }

    const { data: folder, error } = await supabase
      .from("folders")
      .insert({ name })
      .select("id, name, created_at, updated_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ folder }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
