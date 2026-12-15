import { validateUploadedImage } from "./file-validation";

export interface RequestAuditMetadata {
  ipAddress: string;
  userAgent: string;
  deviceInfo: string;
}

export function parseDeviceInfo(ua: string): string {
  const browser = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("Chrome/")
    ? "Chrome"
    : ua.includes("Firefox/")
    ? "Firefox"
    : ua.includes("Safari/") && !ua.includes("Chrome/")
    ? "Safari"
    : "Navegador desconocido";

  const os = ua.includes("Windows")
    ? "Windows"
    : ua.includes("iPhone") || ua.includes("iPad")
    ? "iOS"
    : ua.includes("Mac OS")
    ? "macOS"
    : ua.includes("Android")
    ? "Android"
    : ua.includes("Linux")
    ? "Linux"
    : "SO desconocido";

  const formFactor = /Mobile|Android|iPhone|iPad/i.test(ua) ? "Móvil/Tablet" : "Escritorio";
  return `${browser} · ${os} (${formFactor})`;
}

export function extractRequestAudit(request: Request): RequestAuditMetadata {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ipAddress =
    forwarded?.split(",")[0]?.trim() || realIp?.trim() || "127.0.0.1";
  const userAgent = request.headers.get("user-agent") || "unknown";

  return {
    ipAddress,
    userAgent,
    deviceInfo: parseDeviceInfo(userAgent),
  };
}

/**
 * Decodifica un Data URL base64 (ej. data:image/png;base64,...) a Buffer
 * y valida sus magic bytes y tamaño máximo (2 MB).
 */
export function decodeAndValidateSignatureDataUrl(dataUrl: string): {
  valid: boolean;
  buffer?: Buffer;
  mime?: "image/png" | "image/jpeg" | "image/webp";
  error?: string;
} {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) {
    return { valid: false, error: "Formato de imagen de firma inválido." };
  }

  const declaredMime = match[1];
  const buffer = Buffer.from(match[2], "base64");
  const check = validateUploadedImage(buffer, declaredMime);
  if (!check.valid || !check.mime) {
    return { valid: false, error: check.error };
  }

  return { valid: true, buffer, mime: check.mime };
}

export interface SigningLinkValidation {
  valid: boolean;
  reason?: "NOT_FOUND" | "REVOKED" | "EXPIRED";
}

export function validateSigningLinkRecord(
  link: { revoked_at: string | null; expires_at: string } | null,
  now = new Date()
): SigningLinkValidation {
  if (!link) return { valid: false, reason: "NOT_FOUND" };
  if (link.revoked_at) return { valid: false, reason: "REVOKED" };
  if (new Date(link.expires_at).getTime() <= now.getTime()) {
    return { valid: false, reason: "EXPIRED" };
  }
  return { valid: true };
}
