import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateUploadedImage } from "@/lib/security/file-validation";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const formData = await request.formData();
    const file = formData.get("file");
    const kind = formData.get("kind");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Archivo no proporcionado" }, { status: 400 });
    }

    if (kind !== "logo" && kind !== "signature") {
      return NextResponse.json({ error: "Tipo de asset inválido" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const validation = validateUploadedImage(buffer, file.type);

    if (!validation.valid || !validation.mime) {
      return NextResponse.json(
        { error: validation.error ?? "Imagen inválida" },
        { status: 400 }
      );
    }

    const ext =
      validation.mime === "image/png"
        ? "png"
        : validation.mime === "image/webp"
        ? "webp"
        : "jpg";
    const storagePath = `${kind}-${Date.now()}.${ext}`;

    const supabase = createAdminClient();
    const { error: uploadError } = await supabase.storage
      .from("company-assets")
      .upload(storagePath, buffer, {
        contentType: validation.mime,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const column = kind === "logo" ? "logo_path" : "default_signature_path";
    const { data: existing } = await supabase
      .from("company_profile")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("company_profile")
        .update({ [column]: storagePath })
        .eq("id", existing.id);
    } else {
      await supabase
        .from("company_profile")
        .insert({ legal_name: "Prismeton", [column]: storagePath });
    }

    const { data: signed } = await supabase.storage
      .from("company-assets")
      .createSignedUrl(storagePath, 3600);

    return NextResponse.json({
      path: storagePath,
      url: signed?.signedUrl ?? null,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
