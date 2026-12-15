import type { TipTapDocument, TipTapNode } from "@/types/database";

export interface CountryOption {
  code: string;
  name: string;
  lawEs: string;
  lawEn: string;
}

export const SUPPORTED_COUNTRIES: CountryOption[] = [
  {
    code: "MX",
    name: "México",
    lawEs: "las leyes federales y civiles aplicables de los Estados Unidos Mexicanos, sometiéndose a los tribunales competentes de {{ciudad_jurisdiccion}}",
    lawEn: "the applicable federal and civil laws of the United Mexican States, submitting to the competent courts of {{ciudad_jurisdiccion}}",
  },
  {
    code: "US",
    name: "Estados Unidos",
    lawEs: "las leyes del Estado aplicable de los Estados Unidos de América, sometiéndose a los tribunales competentes de {{ciudad_jurisdiccion}}",
    lawEn: "the laws of the applicable State of the United States of America, submitting to the competent courts of {{ciudad_jurisdiccion}}",
  },
  {
    code: "ES",
    name: "España",
    lawEs: "la legislación española vigente, sometiéndose expresamente a los Juzgados y Tribunales de {{ciudad_jurisdiccion}}",
    lawEn: "the laws of Spain, expressly submitting to the competent Courts of {{ciudad_jurisdiccion}}",
  },
  {
    code: "CO",
    name: "Colombia",
    lawEs: "las leyes de la República de Colombia, sometiéndose a la jurisdicción de los jueces de {{ciudad_jurisdiccion}}",
    lawEn: "the laws of the Republic of Colombia, submitting to the jurisdiction of the courts of {{ciudad_jurisdiccion}}",
  },
  {
    code: "AR",
    name: "Argentina",
    lawEs: "las leyes de la República Argentina, sometiéndose a los tribunales ordinarios de {{ciudad_jurisdiccion}}",
    lawEn: "the laws of the Argentine Republic, submitting to the ordinary courts of {{ciudad_jurisdiccion}}",
  },
  {
    code: "CL",
    name: "Chile",
    lawEs: "las leyes de la República de Chile, fijando domicilio y jurisdicción en {{ciudad_jurisdiccion}}",
    lawEn: "the laws of the Republic of Chile, establishing jurisdiction in {{ciudad_jurisdiccion}}",
  },
  {
    code: "INTL",
    name: "Internacional",
    lawEs: "los principios generales del comercio internacional y la legislación acordada en {{ciudad_jurisdiccion}}",
    lawEn: "general principles of international commercial law and the jurisdiction agreed in {{ciudad_jurisdiccion}}",
  },
];

export const SUPPORTED_LANGUAGES = [
  { code: "es", name: "Español" },
  { code: "en", name: "English" },
] as const;

export function getJurisdictionClauseText(countryCode: string, language: string): string {
  const country =
    SUPPORTED_COUNTRIES.find((c) => c.code === countryCode) ?? SUPPORTED_COUNTRIES[0];
  if (language === "en") {
    return `This Agreement shall be governed by and construed in accordance with ${country.lawEn}.`;
  }
  return `El presente contrato se regirá e interpretará de conformidad con ${country.lawEs}.`;
}

/**
 * Inserta o actualiza la cláusula de jurisdicción en un documento TipTap.
 */
export function upsertJurisdictionClause(
  doc: TipTapDocument,
  countryCode: string,
  language: string
): TipTapDocument {
  const headingTitle =
    language === "en" ? "GOVERNING LAW AND JURISDICTION" : "JURISDICCIÓN Y LEY APLICABLE";
  const clauseText = getJurisdictionClauseText(countryCode, language);

  const nodes = [...doc.content];
  const idx = nodes.findIndex(
    (n) =>
      n.type === "heading" &&
      n.content?.some((c) =>
        (c.text ?? "").toLowerCase().match(/jurisdicci|governing law|ley aplicable/)
      )
  );

  const newHeading: TipTapNode = {
    type: "heading",
    attrs: { level: 2 },
    content: [{ type: "text", text: headingTitle }],
  };
  const newParagraph: TipTapNode = {
    type: "paragraph",
    content: [{ type: "text", text: clauseText }],
  };

  if (idx !== -1) {
    nodes[idx] = newHeading;
    if (nodes[idx + 1]?.type === "paragraph") {
      nodes[idx + 1] = newParagraph;
    } else {
      nodes.splice(idx + 1, 0, newParagraph);
    }
  } else {
    nodes.push(newHeading, newParagraph);
  }

  return { type: "doc", content: nodes };
}
