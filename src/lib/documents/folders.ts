export type DocumentAudience = "client" | "employee";

export const DOC_AUDIENCE_VAR_KEY = "_doc_audience";

export function getDocumentAudience(
  variables?: Record<string, string> | null
): DocumentAudience {
  return variables?.[DOC_AUDIENCE_VAR_KEY] === "employee" ? "employee" : "client";
}
