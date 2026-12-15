import type { Client, CompanyProfile, TipTapDocument, TipTapNode } from "@/types/database";

const VARIABLE_REGEX = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export interface VariableDefinition {
  key: string;
  label: string;
  category: "empresa" | "cliente" | "contrato";
}

/**
 * Catálogo base de variables recomendadas para autocompletado en el editor.
 */
export const STANDARD_VARIABLES: VariableDefinition[] = [
  { key: "empresa_nombre", label: "Nombre legal de empresa", category: "empresa" },
  { key: "empresa_representante", label: "Representante legal", category: "empresa" },
  { key: "empresa_rfc_nif", label: "RFC / NIF / ID Fiscal", category: "empresa" },
  { key: "empresa_direccion", label: "Dirección de empresa", category: "empresa" },
  { key: "empresa_email", label: "Correo de empresa", category: "empresa" },
  { key: "empresa_telefono", label: "Teléfono de empresa", category: "empresa" },
  { key: "empresa_cuenta_pago", label: "Cuenta / Datos de pago", category: "empresa" },
  { key: "cliente_nombre", label: "Nombre del cliente", category: "cliente" },
  { key: "cliente_empresa", label: "Empresa del cliente", category: "cliente" },
  { key: "cliente_email", label: "Correo del cliente", category: "cliente" },
  { key: "cliente_telefono", label: "Teléfono del cliente", category: "cliente" },
  { key: "cliente_direccion", label: "Dirección del cliente", category: "cliente" },
  { key: "cliente_rfc_nif", label: "RFC / NIF del cliente", category: "cliente" },
  { key: "fecha_actual", label: "Fecha actual", category: "contrato" },
  { key: "monto_total", label: "Monto total", category: "contrato" },
  { key: "moneda", label: "Moneda (USD/MXN/EUR)", category: "contrato" },
  { key: "forma_pago", label: "Forma de pago", category: "contrato" },
  { key: "plazo_entrega", label: "Plazo de entrega", category: "contrato" },
  { key: "ciudad_jurisdiccion", label: "Ciudad / Jurisdicción", category: "contrato" },
];

/**
 * Extrae nombres únicos de variables {{nombre_variable}} de un texto plano.
 */
export function extractVariablesFromText(text: string): string[] {
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  const regex = new RegExp(VARIABLE_REGEX.source, "g");
  while ((match = regex.exec(text)) !== null) {
    if (match[1]) {
      found.add(match[1]);
    }
  }
  return Array.from(found);
}

/**
 * Extrae todas las variables únicas de un documento TipTap JSON
 * (tanto nodos personalizados `variable` como texto con {{...}}).
 */
export function extractVariablesFromTipTap(doc: TipTapDocument): string[] {
  const found = new Set<string>();

  function walk(node: TipTapNode) {
    if (node.type === "variable" && typeof node.attrs?.name === "string") {
      found.add(node.attrs.name);
    }
    if (typeof node.text === "string") {
      for (const v of extractVariablesFromText(node.text)) {
        found.add(v);
      }
    }
    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
    }
  }

  walk(doc);
  return Array.from(found);
}

/**
 * Sustituye {{nombre_variable}} en un texto plano.
 * Si la variable no tiene valor o está vacía, conserva {{nombre_variable}}.
 */
export function substituteVariablesInText(
  text: string,
  values: Record<string, string>
): string {
  return text.replace(VARIABLE_REGEX, (fullMatch, key: string) => {
    const val = values[key];
    return val !== undefined && val.trim() !== "" ? val : fullMatch;
  });
}

/**
 * Devuelve una copia del documento TipTap JSON con todas las variables sustituidas.
 * Convierte nodos `variable` en nodos `text` si tienen valor asignado.
 */
export function substituteVariablesInTipTap(
  doc: TipTapDocument,
  values: Record<string, string>
): TipTapDocument {
  function transformNode(node: TipTapNode): TipTapNode {
    if (node.type === "variable" && typeof node.attrs?.name === "string") {
      const key = node.attrs.name;
      const val = values[key];
      if (val !== undefined && val.trim() !== "") {
        return {
          type: "text",
          text: val,
          marks: node.marks,
        };
      }
      return {
        type: "text",
        text: `{{${key}}}`,
        marks: node.marks,
      };
    }

    const next: TipTapNode = { ...node };
    if (typeof next.text === "string") {
      next.text = substituteVariablesInText(next.text, values);
    }
    if (Array.isArray(next.content)) {
      next.content = next.content.map(transformNode);
    }
    return next;
  }

  return transformNode(doc) as TipTapDocument;
}

/**
 * Retorna las variables presentes en el documento que aún no tienen valor.
 */
export function findMissingVariables(
  doc: TipTapDocument,
  values: Record<string, string>
): string[] {
  const used = extractVariablesFromTipTap(doc);
  return used.filter((key) => !values[key] || values[key].trim() === "");
}

/**
 * Construye el diccionario de variables globales a partir del perfil de empresa.
 */
export function buildCompanyVariables(
  profile: Partial<CompanyProfile> | null
): Record<string, string> {
  const today = new Date().toLocaleDateString("es-ES", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (!profile) {
    return { fecha_actual: today };
  }

  return {
    empresa_nombre: profile.legal_name ?? "",
    empresa_representante: profile.representative_name ?? "",
    empresa_rfc_nif: profile.tax_id ?? "",
    empresa_direccion: profile.address ?? "",
    empresa_email: profile.email ?? "",
    empresa_telefono: profile.phone ?? "",
    empresa_web: profile.website ?? "",
    empresa_cuenta_pago: profile.payment_details ?? "",
    fecha_actual: today,
  };
}

/**
 * Construye el diccionario de variables reutilizables a partir de un cliente.
 */
export function buildClientVariables(
  client: Partial<Client> | null
): Record<string, string> {
  if (!client) return {};
  return {
    cliente_nombre: client.name ?? "",
    cliente_empresa: client.company_name ?? "",
    cliente_email: client.email ?? "",
    cliente_telefono: client.phone ?? "",
    cliente_direccion: client.address ?? "",
    cliente_rfc_nif: client.tax_id ?? "",
    ...(client.custom_variables ?? {}),
  };
}
