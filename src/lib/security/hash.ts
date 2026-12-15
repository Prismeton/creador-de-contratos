import crypto from "crypto";
import type { OptionalSections, TipTapDocument } from "@/types/database";

/**
 * Calcula el hash SHA-256 en hexadecimal minúscula.
 */
export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

/**
 * Serialización JSON determinista (ordena claves recursivamente) para que
 * el hash SHA-256 del documento sea reproducible ante cualquier orden de claves.
 */
export function canonicalJsonStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJsonStringify(item)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJsonStringify(v)}`)
    .join(",")}}`;
}

/**
 * Calcula el hash SHA-256 canónico del estado del contrato al momento de firmar.
 */
export function computeContractHash(payload: {
  title: string;
  content_json: TipTapDocument;
  variables_values: Record<string, string>;
  optional_sections: OptionalSections;
}): string {
  return sha256Hex(canonicalJsonStringify(payload));
}

/**
 * Genera un token criptográfico aleatorio de 256 bits (URL-safe) y su hash SHA-256.
 * Solo el hash se almacena en la base de datos.
 */
export function generateSigningToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256Hex(rawToken);
  return { rawToken, tokenHash };
}
