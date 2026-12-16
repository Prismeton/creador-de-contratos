import { describe, it, expect } from "vitest";
import {
  extractVariablesFromTipTap,
  substituteVariablesInTipTap,
  findMissingVariables,
} from "@/lib/variables/engine";
import { sanitizeHtml, sanitizeTipTapDocument } from "@/lib/security/sanitize";
import { computeContractHash, generateSigningToken } from "@/lib/security/hash";
import { validateUploadedImage } from "@/lib/security/file-validation";
import { generateContractPdfBuffer } from "@/lib/export/pdf";
import { generateContractDocxBuffer } from "@/lib/export/docx";
import { DEFAULT_OPTIONAL_SECTIONS, type TipTapDocument } from "@/types/database";

const SAMPLE_DOC: TipTapDocument = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "CONTRATO DE PRUEBA" }],
    },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Empresa: " },
        { type: "variable", attrs: { name: "empresa_nombre" } },
        { type: "text", text: " | Cliente: {{cliente_nombre}} | Monto: {{monto_total}}" },
      ],
    },
  ],
};

describe("Motor de variables", () => {
  it("extrae variables de nodos personalizados y texto {{...}}", () => {
    const vars = extractVariablesFromTipTap(SAMPLE_DOC);
    expect(vars).toEqual(["empresa_nombre", "cliente_nombre", "monto_total"]);
  });

  it("sustituye variables y detecta las faltantes", () => {
    const values = {
      empresa_nombre: "Prismeton S.A.",
      cliente_nombre: "Ana López",
    };
    const missing = findMissingVariables(SAMPLE_DOC, values);
    expect(missing).toEqual(["monto_total"]);

    const resolved = substituteVariablesInTipTap(SAMPLE_DOC, values);
    const para = resolved.content[1];
    expect(para.content?.[1].text).toBe("Prismeton S.A.");
    expect(para.content?.[2].text).toContain("Ana López");
    expect(para.content?.[2].text).toContain("{{monto_total}}");
  });
});

describe("Seguridad: sanitización, hash y validación de imágenes", () => {
  it("elimina scripts y atributos peligrosos en HTML y TipTap JSON", () => {
    const dirtyHtml = '<p onclick="alert(1)">Hola</p><script>alert("xss")</script>';
    const cleanHtml = sanitizeHtml(dirtyHtml);
    expect(cleanHtml).toBe("<p>Hola</p>");

    const dirtyDoc = {
      type: "doc",
      content: [
        { type: "script", content: [{ type: "text", text: "malicious" }] },
        { type: "paragraph", content: [{ type: "text", text: "Seguro" }] },
      ],
    } as unknown as TipTapDocument;

    const cleanDoc = sanitizeTipTapDocument(dirtyDoc);
    expect(cleanDoc.content).toHaveLength(1);
    expect(cleanDoc.content[0].type).toBe("paragraph");
  });

  it("calcula hash SHA-256 determinista independientemente del orden de claves", () => {
    const h1 = computeContractHash({
      title: "Contrato A",
      content_json: SAMPLE_DOC,
      variables_values: { a: "1", b: "2" },
      optional_sections: DEFAULT_OPTIONAL_SECTIONS,
    });
    const h2 = computeContractHash({
      title: "Contrato A",
      content_json: SAMPLE_DOC,
      variables_values: { b: "2", a: "1" },
      optional_sections: DEFAULT_OPTIONAL_SECTIONS,
    });
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
  });

  it("genera tokens criptográficos únicos y su hash SHA-256", () => {
    const t1 = generateSigningToken();
    const t2 = generateSigningToken();
    expect(t1.rawToken.length).toBeGreaterThanOrEqual(32);
    expect(t1.tokenHash).toHaveLength(64);
    expect(t1.rawToken).not.toBe(t2.rawToken);
  });

  it("valida magic bytes y tamaño de imágenes subidas", () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(validateUploadedImage(validPng, "image/png").valid).toBe(true);

    const fakePng = Buffer.from("<html>not a png</html>");
    expect(validateUploadedImage(fakePng, "image/png").valid).toBe(false);
  });
});

describe("Exportación de documentos (PDF y Word)", () => {
  it("genera un PDF válido en servidor", async () => {
    const pdf = await generateContractPdfBuffer({
      title: "Contrato de Prueba",
      companyName: "Prismeton",
      content: SAMPLE_DOC,
      variables: { empresa_nombre: "Prismeton", cliente_nombre: "ACME", monto_total: "$1,000" },
      pageSize: "A4",
      theme: "corporate",
      includeLegalNotice: true,
    });
    expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });

  it("genera un DOCX válido en servidor", async () => {
    const docx = await generateContractDocxBuffer({
      title: "Contrato de Prueba",
      companyName: "Prismeton",
      content: SAMPLE_DOC,
      variables: { empresa_nombre: "Prismeton", cliente_nombre: "ACME", monto_total: "$1,000" },
      pageSize: "LETTER",
      includeLegalNotice: true,
    });
    expect(docx.subarray(0, 2).toString("ascii")).toBe("PK");
  });

  it("preserva el atributo size en marcas fontSize al sanitizar TipTap JSON", () => {
    const docWithSize = sanitizeTipTapDocument({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Título grande",
              marks: [{ type: "fontSize", attrs: { size: "24px" } }],
            },
          ],
        },
      ],
    });
    expect(docWithSize.content[0].content?.[0].marks?.[0]).toEqual({
      type: "fontSize",
      attrs: { size: "24px" },
    });
  });

  it("exporta PDF y DOCX con tamaños en px y alineación centrada sin errores", async () => {
    const customDoc: TipTapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { textAlign: "center" },
          content: [
            {
              type: "text",
              text: "Prueba Grande",
              marks: [{ type: "bold" }, { type: "fontSize", attrs: { size: "48px" } }],
            },
          ],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Línea normal siguiente" }],
        },
      ],
    };

    const pdf = await generateContractPdfBuffer({
      title: "Contrato Prueba",
      companyName: "Prismeton",
      content: customDoc,
      variables: {},
      pageSize: "A4",
      theme: "corporate",
      includeLegalNotice: true,
    });
    const docx = await generateContractDocxBuffer({
      title: "Contrato Prueba",
      companyName: "Prismeton",
      content: customDoc,
      variables: {},
      pageSize: "A4",
      includeLegalNotice: true,
    });

    expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
    expect(docx.subarray(0, 2).toString("ascii")).toBe("PK");
  });
});
