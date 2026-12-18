export type DocumentAudience = "client" | "employee";
export type SignatureMode = "multi" | "solo";

export const DOC_AUDIENCE_VAR_KEY = "_doc_audience";
export const DOC_SIGNATURE_MODE_VAR_KEY = "_signature_mode";

export function getDocumentAudience(
  variables?: Record<string, string> | null
): DocumentAudience {
  return variables?.[DOC_AUDIENCE_VAR_KEY] === "employee" ? "employee" : "client";
}

export function getSignatureMode(
  variables?: Record<string, string> | null
): SignatureMode {
  return variables?.[DOC_SIGNATURE_MODE_VAR_KEY] === "solo" ? "solo" : "multi";
}
