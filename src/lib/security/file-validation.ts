const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

export type AllowedImageMime = "image/png" | "image/jpeg" | "image/webp";

export interface ImageValidationResult {
  valid: boolean;
  mime?: AllowedImageMime;
  error?: string;
}

/**
 * Valida una imagen subida (logo o firma) comprobando tamaño máximo y
 * magic bytes reales del binario para evitar suplantación de extensión/MIME.
 */
export function validateUploadedImage(buffer: Buffer, declaredMime?: string): ImageValidationResult {
  if (buffer.length === 0) {
    return { valid: false, error: "El archivo está vacío." };
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    return { valid: false, error: "La imagen supera el límite permitido de 2 MB." };
  }

  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime) {
    return {
      valid: false,
      error: "Formato de imagen no válido. Solo se permiten PNG, JPEG o WebP.",
    };
  }

  if (declaredMime && declaredMime !== detectedMime) {
    // Permitir image/jpg como alias común de image/jpeg
    if (!(declaredMime === "image/jpg" && detectedMime === "image/jpeg")) {
      return {
        valid: false,
        error: "El tipo MIME declarado no coincide con el contenido real del archivo.",
      };
    }
  }

  return { valid: true, mime: detectedMime };
}

function detectImageMimeFromMagicBytes(buf: Buffer): AllowedImageMime | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}
