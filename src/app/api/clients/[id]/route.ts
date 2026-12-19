import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireAdminWithPassword } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const updateClientSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  company_name: z.string().max(200).optional(),
  email: z.string().max(200).optional(),
  phone: z.string().max(100).optional(),
  address: z.string().max(400).optional(),
  tax_id: z.string().max(100).optional(),
  custom_variables: z.record(z.string(), z.string()).optional(),
  notes: z.string().max(1000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateClientSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("clients")
      .update(parsed.data)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ client: data });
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
    const { error } = await supabase.from("clients").delete().eq("id", id);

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
