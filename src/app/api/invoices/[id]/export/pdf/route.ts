import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateInvoicePdfBuffer } from "@/lib/export/invoice-pdf";
import { safeFilename } from "@/lib/export/load-contract";
import type { CompanyProfile, Invoice } from "@/types/database";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { data: invoice } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!invoice) {
      return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    let logoBuffer: Buffer | null = null;
    if (profile?.logo_path) {
      const { data: downloaded } = await supabase.storage
        .from("company-assets")
        .download(profile.logo_path);
      if (downloaded) {
        logoBuffer = Buffer.from(await downloaded.arrayBuffer());
      }
    }

    const pdfBuffer = await generateInvoicePdfBuffer({
      invoice: invoice as Invoice,
      profile: (profile as CompanyProfile) ?? null,
      logoBuffer,
    });

    const filename = safeFilename(`Factura-${invoice.invoice_number}`, "pdf");
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Error al generar el PDF de la factura" },
      { status: 500 }
    );
  }
}
