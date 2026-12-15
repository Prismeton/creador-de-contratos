// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  decodeAndValidateSignatureDataUrl,
  parseDeviceInfo,
  validateSigningLinkRecord,
} from "@/lib/security/audit";
import { generateContractPdfBuffer } from "@/lib/export/pdf";
import type { ContractSignature, TipTapDocument } from "@/types/database";

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

describe("Validación de enlaces de firma y auditoría (Fase 4)", () => {
  it("valida enlaces activos, expirados, revocados e inexistentes", () => {
    const now = new Date("2026-06-01T12:00:00Z");

    expect(validateSigningLinkRecord(null, now)).toEqual({
      valid: false,
      reason: "NOT_FOUND",
    });

    expect(
      validateSigningLinkRecord(
        { revoked_at: "2026-05-30T00:00:00Z", expires_at: "2026-06-10T00:00:00Z" },
        now
      )
    ).toEqual({ valid: false, reason: "REVOKED" });

    expect(
      validateSigningLinkRecord(
        { revoked_at: null, expires_at: "2026-05-31T23:59:59Z" },
        now
      )
    ).toEqual({ valid: false, reason: "EXPIRED" });

    expect(
      validateSigningLinkRecord(
        { revoked_at: null, expires_at: "2026-06-05T00:00:00Z" },
        now
      )
    ).toEqual({ valid: true });
  });

  it("decodifica y valida Data URLs de firma", () => {
    const ok = decodeAndValidateSignatureDataUrl(`data:image/png;base64,${TINY_PNG_BASE64}`);
    expect(ok.valid).toBe(true);
    expect(ok.mime).toBe("image/png");

    const bad = decodeAndValidateSignatureDataUrl("data:image/png;base64,bm90YXBuZw==");
    expect(bad.valid).toBe(false);
  });

  it("detecta navegador, sistema operativo y dispositivo", () => {
    expect(
      parseDeviceInfo("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0")
    ).toContain("Chrome · Windows (Escritorio)");

    expect(
      parseDeviceInfo("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1")
    ).toContain("Safari · iOS (Móvil/Tablet)");
  });

  it("genera PDF con firmas incrustadas y página de Certificado", async () => {
    const doc: TipTapDocument = {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Acuerdo firmado." }] }],
    };
    const pngBuf = Buffer.from(TINY_PNG_BASE64, "base64");
    const sigs: Array<ContractSignature & { imageBuffer?: Buffer | null }> = [
      {
        id: "sig-1",
        contract_id: "c-1",
        signing_link_id: "l-1",
        signer_role: "client",
        signer_name: "Ana López",
        signer_email: "ana@cliente.com",
        signature_type: "drawn",
        signature_image_path: "c-1/client.png",
        typed_font: null,
        consent_accepted: true,
        consent_text: "Acepto firmar electrónicamente.",
        document_hash_sha256: "abc123",
        ip_address: "192.0.2.1",
        user_agent: "Chrome",
        device_info: "Chrome · Windows (Escritorio)",
        signer_timezone: "America/Mexico_City",
        signed_at_utc: "2026-06-01T12:00:00Z",
        imageBuffer: pngBuf,
      },
    ];

    const pdf = await generateContractPdfBuffer({
      contractId: "c-1",
      title: "Contrato Firmado",
      companyName: "Prismeton",
      content: doc,
      variables: {},
      pageSize: "A4",
      theme: "corporate",
      includeLegalNotice: true,
      documentHash: "abc123",
      signatures: sigs,
    });

    expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
    expect(pdf.length).toBeGreaterThan(1500);
  });
});
