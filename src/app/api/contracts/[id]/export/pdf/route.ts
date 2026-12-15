import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { generateContractPdfBuffer } from "@/lib/export/pdf";
import { loadContractForExport, safeFilename } from "@/lib/export/load-contract";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const loaded = await loadContractForExport(id);

    if (!loaded) {
      return NextResponse.json({ error: "Contrato no encontrado" }, { status: 404 });
    }

    const { contract, profile, logoBuffer, signatures } = loaded;
    const pdfBuffer = await generateContractPdfBuffer({
      contractId: contract.id,
      title: contract.title,
      companyName: profile?.legal_name || "Prismeton",
      content: contract.content_json,
      variables: contract.variables_values ?? {},
      pageSize: contract.page_size,
      theme: contract.theme,
      includeLegalNotice: contract.include_legal_notice,
      includeCoverPage: Boolean(contract.optional_sections?.cover_page),
      includeSignatures: contract.optional_sections?.signatures !== false,
      logoBuffer,
      accentColor: profile?.brand_settings?.accentColor,
      documentHash: contract.document_hash,
      signatures,
    });

    const filename = safeFilename(contract.title, "pdf");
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
      { error: "Error al generar el PDF del contrato" },
      { status: 500 }
    );
  }
}
