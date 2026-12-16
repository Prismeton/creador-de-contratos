import type { BrandSettings } from "@/types/database";

export type DocumentAudience = "client" | "employee";

export const DOC_FOLDER_VAR_KEY = "_doc_folder";
export const DOC_AUDIENCE_VAR_KEY = "_doc_audience";

export const DEFAULT_DOCUMENT_FOLDERS: string[] = [];

export function getDocumentFolders(brandSettings?: BrandSettings | null): string[] {
  const saved = brandSettings?.folders;
  if (Array.isArray(saved)) {
    return Array.from(new Set(saved.map((f) => f.trim()).filter(Boolean)));
  }
  return [];
}

export function getDocumentFolder(variables?: Record<string, string> | null): string {
  return variables?.[DOC_FOLDER_VAR_KEY]?.trim() || "";
}

export function getDocumentAudience(
  variables?: Record<string, string> | null
): DocumentAudience {
  return variables?.[DOC_AUDIENCE_VAR_KEY] === "employee" ? "employee" : "client";
}
