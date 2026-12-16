import type { BrandSettings } from "@/types/database";

export type DocumentAudience = "client" | "employee";

export const DOC_FOLDER_VAR_KEY = "_doc_folder";
export const DOC_AUDIENCE_VAR_KEY = "_doc_audience";

export const DEFAULT_DOCUMENT_FOLDERS: string[] = [
  "Contratos",
  "Constancias",
  "Permisos",
  "Actas",
  "Cartas",
];

export function getDocumentFolders(brandSettings?: BrandSettings | null): string[] {
  const saved = brandSettings?.folders;
  if (Array.isArray(saved) && saved.length > 0) {
    return Array.from(new Set(saved.map((f) => f.trim()).filter(Boolean)));
  }
  return DEFAULT_DOCUMENT_FOLDERS;
}

export function getDocumentFolder(variables?: Record<string, string> | null): string {
  return variables?.[DOC_FOLDER_VAR_KEY]?.trim() || "";
}

export function getDocumentAudience(
  variables?: Record<string, string> | null
): DocumentAudience {
  return variables?.[DOC_AUDIENCE_VAR_KEY] === "employee" ? "employee" : "client";
}
