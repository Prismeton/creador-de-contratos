import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { generateContractDocxBuffer } from "@/lib/export/docx";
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
    const docxBuffer = await generateContractDocxBuffer({
      title: contract.title,
      companyName: profile?.legal_name || "Prismeton",
      content: contract.content_json,
      variables: contract.variables_values ?? {},
      pageSize: contract.page_size,
      includeLegalNotice: contract.include_legal_notice,
      includeCoverPage: Boolean(contract.optional_sections?.cover_page),
      includeSignatures: contract.optional_sections?.signatures !== false,
      logoBuffer,
      signatures,
    });

    const filename = safeFilename(contract.title, "docx");
    return new NextResponse(new Uint8Array(docxBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Error al generar el archivo Word" },
      { status: 500 }
    );
  }
}
