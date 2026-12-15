import { describe, it, expect } from "vitest";
import { DEFAULT_TEMPLATES } from "@/lib/templates/default-templates";
import { upsertJurisdictionClause } from "@/lib/templates/jurisdiction";
import { buildClientVariables } from "@/lib/variables/engine";
import { sanitizeTipTapDocument } from "@/lib/security/sanitize";
import type { TipTapDocument } from "@/types/database";

describe("Plantillas predeterminadas (Fase 2)", () => {
  it("incluye las 7 plantillas obligatorias con contenido TipTap válido", () => {
    expect(DEFAULT_TEMPLATES.length).toBeGreaterThanOrEqual(7);
    const names = DEFAULT_TEMPLATES.map((t) => t.name.toLowerCase());
    expect(names.some((n) => n.includes("prestación de servicios"))).toBe(true);
    expect(names.some((n) => n.includes("edición de video"))).toBe(true);
    expect(names.some((n) => n.includes("alianza"))).toBe(true);
    expect(names.some((n) => n.includes("nda"))).toBe(true);
    expect(names.some((n) => n.includes("retainer"))).toBe(true);
    expect(names.some((n) => n.includes("freelance"))).toBe(true);
    expect(names.some((n) => n.includes("imagen"))).toBe(true);

    for (const tpl of DEFAULT_TEMPLATES) {
      const sanitized = sanitizeTipTapDocument(tpl.content_json);
      expect(sanitized.content.length).toBeGreaterThan(2);
    }
  });
});

describe("Libreta de clientes y jurisdicción", () => {
  it("construye variables de cliente incluyendo custom_variables", () => {
    const vars = buildClientVariables({
      name: "Carlos Ruiz",
      company_name: "Studio Norte",
      email: "carlos@studionorte.mx",
      phone: "555-0101",
      address: "CDMX",
      tax_id: "RUC123",
      custom_variables: { proyecto_clave: "PRJ-99" },
    });
    expect(vars.cliente_nombre).toBe("Carlos Ruiz");
    expect(vars.cliente_empresa).toBe("Studio Norte");
    expect(vars.proyecto_clave).toBe("PRJ-99");
  });

  it("actualiza o inserta cláusula de jurisdicción según país e idioma", () => {
    const base: TipTapDocument = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "OBJETO" }] },
        { type: "paragraph", content: [{ type: "text", text: "Servicios." }] },
      ],
    };

    const esDoc = upsertJurisdictionClause(base, "ES", "es");
    const lastTextEs = esDoc.content[esDoc.content.length - 1].content?.[0].text ?? "";
    expect(lastTextEs).toContain("legislación española");

    const enDoc = upsertJurisdictionClause(esDoc, "US", "en");
    const lastTextEn = enDoc.content[enDoc.content.length - 1].content?.[0].text ?? "";
    expect(lastTextEn).toContain("United States of America");
  });
});
