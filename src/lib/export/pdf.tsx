import React from "react";
import fs from "node:fs";
import path from "node:path";
import {
  Document,
  Font,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
  renderToBuffer,
} from "@react-pdf/renderer";
import {
  LEGAL_NOTICE_TEXT,
  type ContractSignature,
  type ContractTheme,
  type PageSize,
  type TipTapDocument,
  type TipTapNode,
} from "@/types/database";
import { substituteVariablesInTipTap } from "@/lib/variables/engine";
import { parseSignatureSlots } from "@/lib/signatures/slots";

export interface SignatureWithBuffer extends ContractSignature {
  imageBuffer?: Buffer | null;
}

interface PdfExportOptions {
  contractId?: string;
  title: string;
  companyName: string;
  content: TipTapDocument;
  variables: Record<string, string>;
  pageSize: PageSize;
  theme: ContractTheme;
  includeLegalNotice: boolean;
  includeCoverPage?: boolean;
  includeSignatures?: boolean;
  autoClauseNumbers?: boolean;
  logoBuffer?: Buffer | null;
  accentColor?: string;
  documentHash?: string | null;
  signatures?: SignatureWithBuffer[];
}

const FONTS_DIR = path.join(process.cwd(), "public", "fonts");
const ROBOTO_REGULAR = path.join(FONTS_DIR, "Roboto-Regular.ttf");
const ROBOTO_BOLD = path.join(FONTS_DIR, "Roboto-Bold.ttf");
const ROBOTO_ITALIC = path.join(FONTS_DIR, "Roboto-Italic.ttf");
const ROBOTO_BOLD_ITALIC = path.join(FONTS_DIR, "Roboto-BoldItalic.ttf");

const HAS_ROBOTO =
  fs.existsSync(ROBOTO_REGULAR) &&
  fs.existsSync(ROBOTO_BOLD) &&
  fs.existsSync(ROBOTO_ITALIC) &&
  fs.existsSync(ROBOTO_BOLD_ITALIC);

if (HAS_ROBOTO) {
  Font.register({
    family: "ContractRoboto",
    fonts: [
      { src: ROBOTO_REGULAR, fontWeight: "normal", fontStyle: "normal" },
      { src: ROBOTO_BOLD, fontWeight: "bold", fontStyle: "normal" },
      { src: ROBOTO_ITALIC, fontWeight: "normal", fontStyle: "italic" },
      { src: ROBOTO_BOLD_ITALIC, fontWeight: "bold", fontStyle: "italic" },
    ],
  });
}

Font.registerHyphenationCallback((word) => [word]);

const PDF_FONT_FAMILY = HAS_ROBOTO ? "ContractRoboto" : "Helvetica";

const styles = StyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 48,
    paddingHorizontal: 42,
    fontFamily: PDF_FONT_FAMILY,
    fontSize: 10.5,
    color: "#171717",
    lineHeight: 1.35,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1.5,
    paddingBottom: 12,
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#0f172a",
  },
  headerSub: {
    fontSize: 9,
    color: "#64748b",
    marginTop: 2,
  },
  logo: {
    width: 90,
    height: 36,
    objectFit: "contain",
  },
  h1: {
    fontSize: 15,
    fontWeight: "bold",
    marginTop: 4,
    marginBottom: 3,
    color: "#0f172a",
  },
  h2: {
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 5,
    marginBottom: 2,
    color: "#0f172a",
  },
  h3: {
    fontSize: 11,
    fontWeight: "bold",
    marginTop: 4,
    marginBottom: 2,
    color: "#1e293b",
  },
  paragraph: {
    marginBottom: 0,
  },
  listItem: {
    flexDirection: "row",
    marginBottom: 4,
    paddingLeft: 10,
  },
  listBullet: {
    width: 14,
    fontWeight: "bold",
  },
  listContent: {
    flex: 1,
  },
  table: {
    marginVertical: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
  },
  tableCell: {
    flex: 1,
    padding: 5,
    borderRightWidth: 1,
    borderRightColor: "#cbd5e1",
    fontSize: 9.5,
  },
  tableHeader: {
    backgroundColor: "#f8fafc",
    fontWeight: "bold",
  },
  signatureBlock: {
    marginTop: 36,
    gap: 18,
  },
  signatureRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 24,
  },
  signatureCol: {
    flex: 1,
    alignItems: "center",
  },
  signatureNameTop: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#0f172a",
    marginBottom: 4,
    textAlign: "center",
  },
  signatureArea: {
    width: "100%",
    height: 36,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 4,
  },
  signatureLineBox: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: "#94a3b8",
    paddingTop: 5,
    alignItems: "center",
  },
  signatureImg: {
    width: 130,
    height: 46,
    objectFit: "contain",
  },
  sealBadge: {
    marginTop: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "#ecfdf5",
    borderWidth: 0.75,
    borderColor: "#10b981",
    borderRadius: 3,
    fontSize: 7,
    color: "#047857",
    fontWeight: "bold",
  },
  signatureLabel: {
    fontSize: 9,
    color: "#475569",
  },
  certCard: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 12,
    marginBottom: 12,
    backgroundColor: "#f8fafc",
  },
  certRow: {
    fontSize: 8.5,
    marginBottom: 3,
    color: "#334155",
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 42,
    right: 42,
    borderTopWidth: 0.5,
    borderTopColor: "#cbd5e1",
    paddingTop: 6,
    textAlign: "center",
    fontSize: 7.5,
    color: "#64748b",
  },
});

function extractPlainText(node: TipTapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!node.content) return "";
  return node.content.map(extractPlainText).join("");
}

function getMaxRunFontSizePt(nodes: TipTapNode[] | undefined, fallbackPt: number): number {
  if (!nodes || nodes.length === 0) return fallbackPt;
  let maxPt = fallbackPt;
  for (const node of nodes) {
    const fontSizeMark = node.marks?.find((m) => m.type === "fontSize");
    const raw =
      typeof fontSizeMark?.attrs?.size === "string"
        ? parseFloat(fontSizeMark.attrs.size)
        : NaN;
    if (Number.isFinite(raw) && raw > 0) {
      maxPt = Math.max(maxPt, raw * 0.75);
    }
  }
  return maxPt;
}

function renderTextRuns(nodes: TipTapNode[] | undefined): React.ReactNode {
  if (!nodes || nodes.length === 0) return "\u00A0";
  return nodes.map((node, idx) => {
    if (node.type === "hardBreak") {
      return "\n";
    }
    const text = node.text ?? extractPlainText(node);
    const marks = node.marks ?? [];
    const isBold = marks.some((m) => m.type === "bold");
    const isItalic = marks.some((m) => m.type === "italic");
    const isUnderline = marks.some((m) => m.type === "underline");
    const fontSizeMark = marks.find((m) => m.type === "fontSize");
    const rawSize = typeof fontSizeMark?.attrs?.size === "string" ? parseFloat(fontSizeMark.attrs.size) : NaN;
    const fontSizePt = Number.isFinite(rawSize) && rawSize > 0 ? rawSize * 0.75 : undefined;

    if (HAS_ROBOTO) {
      return (
        <Text
          key={idx}
          style={{
            fontFamily: PDF_FONT_FAMILY,
            fontWeight: isBold ? "bold" : "normal",
            fontStyle: isItalic ? "italic" : "normal",
            fontSize: fontSizePt,
            textDecoration: isUnderline ? "underline" : undefined,
          }}
        >
          {text}
        </Text>
      );
    }

    const fontFamily =
      isBold && isItalic
        ? "Helvetica-BoldOblique"
        : isBold
        ? "Helvetica-Bold"
        : isItalic
        ? "Helvetica-Oblique"
        : "Helvetica";

    return (
      <Text
        key={idx}
        style={{
          fontFamily,
          fontSize: fontSizePt,
          textDecoration: isUnderline ? "underline" : undefined,
        }}
      >
        {text}
      </Text>
    );
  });
}

function bufferToImageSrc(buf: Buffer): string {
  const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const mime = isJpeg ? "image/jpeg" : "image/png";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

function getAlignStyle(node: TipTapNode): "left" | "center" | "right" | "justify" {
  const align = node.attrs?.textAlign;
  if (align === "center" || align === "right" || align === "justify") {
    return align;
  }
  return "left";
}

export async function generateContractPdfBuffer(options: PdfExportOptions): Promise<Buffer> {
  const resolved = substituteVariablesInTipTap(options.content, options.variables);
  const borderColor =
    options.theme === "prismeton"
      ? options.accentColor ?? "#2563eb"
      : options.theme === "modern"
      ? "#0284c7"
      : "#0f172a";

  let clauseCounter = 0;

  const renderBlock = (node: TipTapNode, idx: number): React.ReactNode => {
    const textAlign = getAlignStyle(node);

    switch (node.type) {
      case "heading": {
        const level = Number(node.attrs?.level ?? 2);
        if (level === 1) {
          const maxPt = getMaxRunFontSizePt(node.content, 15);
          return (
            <Text key={idx} style={[styles.h1, { textAlign, fontSize: maxPt, lineHeight: 1.25 }]}>
              {renderTextRuns(node.content)}
            </Text>
          );
        }
        if (level === 3) {
          const maxPt = getMaxRunFontSizePt(node.content, 11);
          return (
            <Text key={idx} style={[styles.h3, { textAlign, fontSize: maxPt, lineHeight: 1.25 }]}>
              {renderTextRuns(node.content)}
            </Text>
          );
        }
        clauseCounter += 1;
        const prefix = options.autoClauseNumbers !== false ? `${clauseCounter}. ` : "";
        const maxPt = getMaxRunFontSizePt(node.content, 12);
        return (
          <Text key={idx} style={[styles.h2, { textAlign, fontSize: maxPt, lineHeight: 1.25 }]}>
            {prefix}
            {renderTextRuns(node.content)}
          </Text>
        );
      }

      case "paragraph": {
        const maxPt = getMaxRunFontSizePt(node.content, 10.5);
        return (
          <Text key={idx} style={[styles.paragraph, { textAlign, fontSize: maxPt, lineHeight: 1.35 }]}>
            {renderTextRuns(node.content)}
          </Text>
        );
      }

      case "bulletList":
        return (
          <View key={idx} style={{ marginBottom: 4 }}>
            {node.content?.map((li, liIdx) => {
              const inlineNodes = li.content?.find((c) => c.type === "paragraph")?.content ?? li.content;
              return (
                <View key={liIdx} style={styles.listItem}>
                  <Text style={styles.listBullet}>•</Text>
                  <Text style={styles.listContent}>{renderTextRuns(inlineNodes)}</Text>
                </View>
              );
            })}
          </View>
        );

      case "orderedList":
        return (
          <View key={idx} style={{ marginBottom: 4 }}>
            {node.content?.map((li, liIdx) => {
              const inlineNodes = li.content?.find((c) => c.type === "paragraph")?.content ?? li.content;
              return (
                <View key={liIdx} style={styles.listItem}>
                  <Text style={styles.listBullet}>{liIdx + 1}.</Text>
                  <Text style={styles.listContent}>{renderTextRuns(inlineNodes)}</Text>
                </View>
              );
            })}
          </View>
        );

      case "blockquote": {
        const inlineNodes =
          node.content?.find((c) => c.type === "paragraph")?.content ?? node.content;
        return (
          <View
            key={idx}
            style={{
              borderLeftWidth: 2,
              borderLeftColor: "#94a3b8",
              paddingLeft: 10,
              marginVertical: 6,
            }}
          >
            <Text style={{ color: "#475569", textAlign }}>
              {renderTextRuns(inlineNodes)}
            </Text>
          </View>
        );
      }

      case "table":
        return (
          <View key={idx} style={styles.table}>
            {node.content?.map((row, rIdx) => (
              <View key={rIdx} style={styles.tableRow}>
                {row.content?.map((cell, cIdx) => (
                  <Text
                    key={cIdx}
                    style={[
                      styles.tableCell,
                      cell.type === "tableHeader" ? styles.tableHeader : {},
                    ]}
                  >
                    {extractPlainText(cell)}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        );

      case "pageBreak":
        return <View key={idx} break />;

      case "horizontalRule":
        return (
          <View
            key={idx}
            style={{ borderBottomWidth: 1, borderBottomColor: "#cbd5e1", marginVertical: 10 }}
          />
        );

      default:
        return null;
    }
  };

  const clientSig = options.signatures?.find((s) => s.signer_role === "client");
  const adminSig = options.signatures?.find((s) => s.signer_role === "admin");

  const docElement = (
    <Document title={options.title} author={options.companyName}>
      {options.includeCoverPage && (
        <Page
          size={options.pageSize}
          style={[styles.page, { justifyContent: "space-between" }]}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottomWidth: 1,
              borderBottomColor: "#e2e8f0",
              paddingBottom: 12,
            }}
          >
            <Text style={{ fontSize: 9, letterSpacing: 1.5, color: "#64748b" }}>
              {options.companyName.toUpperCase()}
            </Text>
            {options.logoBuffer && (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={bufferToImageSrc(options.logoBuffer)} style={styles.logo} />
            )}
          </View>

          <View style={{ alignItems: "center", paddingHorizontal: 20 }}>
            <Text
              style={{
                fontSize: 9,
                letterSpacing: 2,
                color: "#94a3b8",
                marginBottom: 10,
              }}
            >
              {(options.variables.portada_etiqueta?.trim() || "DOCUMENTO CONTRACTUAL").toUpperCase()}
            </Text>
            <Text
              style={{
                fontSize: 22,
                fontWeight: "bold",
                textAlign: "center",
                color: "#0f172a",
              }}
            >
              {options.title}
            </Text>
            {options.variables.portada_subtitulo ? (
              <Text
                style={{
                  fontSize: 12,
                  color: "#475569",
                  textAlign: "center",
                  marginTop: 10,
                }}
              >
                {options.variables.portada_subtitulo}
              </Text>
            ) : null}
          </View>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              borderTopWidth: 1,
              borderTopColor: "#e2e8f0",
              paddingTop: 14,
            }}
          >
            <View>
              <Text style={{ fontSize: 8, color: "#94a3b8" }}>PREPARADO PARA</Text>
              <Text style={{ fontSize: 10, fontWeight: "bold", marginTop: 2 }}>
                {options.variables.cliente_empresa ||
                  options.variables.cliente_nombre ||
                  "Cliente"}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 8, color: "#94a3b8" }}>EMITIDO POR</Text>
              <Text style={{ fontSize: 10, fontWeight: "bold", marginTop: 2 }}>
                {options.companyName}
              </Text>
              {options.variables.fecha_actual ? (
                <Text style={{ fontSize: 8.5, color: "#64748b", marginTop: 2 }}>
                  {options.variables.fecha_actual}
                </Text>
              ) : null}
            </View>
          </View>
        </Page>
      )}

      <Page size={options.pageSize} style={styles.page}>
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <View>
            <Text style={styles.headerTitle}>{options.title}</Text>
            <Text style={styles.headerSub}>{options.companyName}</Text>
          </View>
          {options.logoBuffer && (
            // eslint-disable-next-line jsx-a11y/alt-text
            <Image src={bufferToImageSrc(options.logoBuffer)} style={styles.logo} />
          )}
        </View>

        <View>{resolved.content.map(renderBlock)}</View>

        {/* Bloque de firmas (dinámico: 1, 2 o más firmantes) */}
        {options.includeSignatures !== false && (() => {
          const slots = parseSignatureSlots(options.variables, options.companyName);
          if (slots.length === 0) return null;
          const rows: (typeof slots)[] = [];
          for (let i = 0; i < slots.length; i += 2) {
            rows.push(slots.slice(i, i + 2));
          }
          return (
            <View style={styles.signatureBlock} wrap={false}>
              {rows.map((row, rIdx) => (
                <View key={rIdx} style={styles.signatureRow}>
                  {row.map((slot) => {
                    const matchedSig =
                      slot.binding === "client"
                        ? clientSig
                        : slot.binding === "admin"
                        ? adminSig
                        : undefined;
                    const displayName = matchedSig?.signer_name || slot.name;
                    return (
                      <View key={slot.id} style={styles.signatureCol}>
                        <Text style={styles.signatureNameTop}>{displayName}</Text>
                        <View style={styles.signatureArea}>
                          {matchedSig?.imageBuffer && (
                            // eslint-disable-next-line jsx-a11y/alt-text
                            <Image
                              src={bufferToImageSrc(matchedSig.imageBuffer)}
                              style={styles.signatureImg}
                            />
                          )}
                        </View>
                        <View style={styles.signatureLineBox}>
                          <Text style={styles.headerSub}>{slot.role}</Text>
                          {matchedSig && (
                            <Text style={styles.sealBadge}>
                              FIRMADO ·{" "}
                              {new Date(matchedSig.signed_at_utc)
                                .toISOString()
                                .slice(0, 16)
                                .replace("T", " ")}{" "}
                              UTC
                            </Text>
                          )}
                        </View>
                      </View>
                    );
                  })}
                  {row.length === 1 && <View style={{ flex: 1 }} />}
                </View>
              ))}
            </View>
          );
        })()}

        {options.includeLegalNotice && (
          <Text style={styles.footer} fixed>
            {LEGAL_NOTICE_TEXT}
          </Text>
        )}
      </Page>

      {/* Página de Certificado de Firma Electrónica */}
      {options.signatures && options.signatures.length > 0 && (
        <Page size={options.pageSize} style={styles.page}>
          <View style={[styles.header, { borderBottomColor: borderColor }]}>
            <View>
              <Text style={styles.headerTitle}>Certificado de Firma Electrónica</Text>
              <Text style={styles.headerSub}>
                Registro de auditoría e integridad · {options.companyName}
              </Text>
            </View>
            <Text style={styles.sealBadge}>DOCUMENTO VERIFICADO</Text>
          </View>

          <View style={styles.certCard}>
            <Text style={[styles.certRow, { fontWeight: "bold", fontSize: 9.5 }]}>
              Documento: {options.title}
            </Text>
            {options.contractId && (
              <Text style={styles.certRow}>ID de Contrato: {options.contractId}</Text>
            )}
            <Text style={styles.certRow}>
              Hash SHA-256 del documento: {options.documentHash || "N/A"}
            </Text>
          </View>

          {options.signatures.map((sig) => (
            <View key={sig.id} style={styles.certCard} wrap={false}>
              <Text style={[styles.certRow, { fontWeight: "bold", fontSize: 9.5 }]}>
                Firmante ({sig.signer_role === "client" ? "Cliente" : "Administrador"}):{" "}
                {sig.signer_name}
              </Text>
              <Text style={styles.certRow}>Correo: {sig.signer_email}</Text>
              <Text style={styles.certRow}>Método de firma: {sig.signature_type}</Text>
              <Text style={styles.certRow}>
                Fecha y hora (UTC): {new Date(sig.signed_at_utc).toISOString()}
              </Text>
              <Text style={styles.certRow}>Zona horaria: {sig.signer_timezone}</Text>
              <Text style={styles.certRow}>Dirección IP: {sig.ip_address}</Text>
              <Text style={styles.certRow}>Dispositivo y navegador: {sig.device_info}</Text>
              <Text style={styles.certRow}>
                Consentimiento: {sig.consent_accepted ? "Aceptado" : "No"} — &quot;
                {sig.consent_text}&quot;
              </Text>
              <Text style={styles.certRow}>Hash al firmar: {sig.document_hash_sha256}</Text>
            </View>
          ))}

          {options.includeLegalNotice && (
            <Text style={styles.footer} fixed>
              {LEGAL_NOTICE_TEXT}
            </Text>
          )}
        </Page>
      )}
    </Document>
  );

  const uint8 = await renderToBuffer(docElement);
  return Buffer.from(uint8);
}
