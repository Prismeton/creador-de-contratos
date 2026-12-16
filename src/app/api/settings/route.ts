import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const companyProfileSchema = z.object({
  legal_name: z.string().min(1, "El nombre legal es obligatorio").max(200).optional(),
  representative_name: z.string().max(200).optional(),
  tax_id: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  email: z.string().max(200).optional(),
  phone: z.string().max(100).optional(),
  website: z.string().max(200).optional(),
  payment_details: z.string().max(1000).optional(),
  brand_settings: z
    .object({
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0f172a"),
      accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563eb"),
      fontFamily: z.string().max(100).default("Inter"),
      folders: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
    })
    .optional(),
  default_expiration_days: z.number().int().min(1).max(365).optional(),
  default_reminder_days: z.number().int().min(1).max(90).optional(),
});

export async function GET() {
  try {
    await requireAdmin();
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let logoUrl: string | null = null;
    let signatureUrl: string | null = null;

    if (data?.logo_path) {
      const { data: signed } = await supabase.storage
        .from("company-assets")
        .createSignedUrl(data.logo_path, 3600);
      logoUrl = signed?.signedUrl ?? null;
    }

    if (data?.default_signature_path) {
      const { data: signed } = await supabase.storage
        .from("company-assets")
        .createSignedUrl(data.default_signature_path, 3600);
      signatureUrl = signed?.signedUrl ?? null;
    }

    return NextResponse.json({
      profile: data,
      logoUrl,
      signatureUrl,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = companyProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from("company_profile")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabase
        .from("company_profile")
        .update(parsed.data)
        .eq("id", existing.id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ profile: data });
    }

    const { data, error } = await supabase
      .from("company_profile")
      .insert(parsed.data)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ profile: data });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
