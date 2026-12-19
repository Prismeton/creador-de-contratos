import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireAdminWithPassword } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const updateFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre de la carpeta es obligatorio")
    .max(60, "El nombre no puede superar los 60 caracteres"),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = updateFolderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Nombre inválido" },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: folder, error } = await supabase
      .from("folders")
      .update({ name: parsed.data.name })
      .eq("id", id)
      .select("id, name, created_at, updated_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ folder });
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

    const { error } = await supabase.from("folders").delete().eq("id", id);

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
