import React from "react";
import fs from "node:fs";
import path from "node:path";
import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { CompanyProfile, Invoice } from "@/types/database";
import { formatMoney, INVOICE_STATUS_LABELS } from "@/lib/invoices/calc";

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
    family: "InvoiceRoboto",
    fonts: [
      { src: ROBOTO_REGULAR, fontWeight: "normal", fontStyle: "normal" },
      { src: ROBOTO_BOLD, fontWeight: "bold", fontStyle: "normal" },
      { src: ROBOTO_ITALIC, fontWeight: "normal", fontStyle: "italic" },
      { src: ROBOTO_BOLD_ITALIC, fontWeight: "bold", fontStyle: "italic" },
    ],
  });
}

Font.registerHyphenationCallback((word) => [word]);

const PDF_FONT = HAS_ROBOTO ? "InvoiceRoboto" : "Helvetica";

const styles = StyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 48,
    paddingHorizontal: 42,
    fontFamily: PDF_FONT,
    fontSize: 10,
    color: "#171717",
    lineHeight: 1.35,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1.5,
    borderBottomColor: "#171717",
    paddingBottom: 14,
    marginBottom: 20,
  },
  logo: {
    width: 100,
    height: 36,
    objectFit: "contain",
    marginBottom: 6,
  },
  companyName: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#171717",
  },
  muted: {
    fontSize: 8.5,
    color: "#525252",
  },
  invoiceLabel: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#171717",
    textAlign: "right",
  },
  invoiceNumber: {
    fontSize: 10.5,
    fontWeight: "bold",
    color: "#525252",
    textAlign: "right",
    marginTop: 2,
  },
  statusBadge: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderWidth: 0.75,
    borderColor: "#171717",
    borderRadius: 3,
    fontSize: 7.5,
    fontWeight: "bold",
    color: "#171717",
    alignSelf: "flex-end",
  },
  infoGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 24,
    marginBottom: 22,
  },
  infoCol: {
    flex: 1,
  },
  sectionLabel: {
    fontSize: 7.5,
    fontWeight: "bold",
    color: "#737373",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  clientName: {
    fontSize: 10.5,
    fontWeight: "bold",
    color: "#171717",
  },
  table: {
    borderWidth: 1,
    borderColor: "#d4d4d4",
    marginBottom: 18,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f5f5f5",
    borderBottomWidth: 1,
    borderBottomColor: "#d4d4d4",
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: "#e5e5e5",
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  colDesc: { flex: 4, paddingRight: 8 },
  colQty: { flex: 1, textAlign: "right" },
  colPrice: { flex: 1.5, textAlign: "right" },
  colTotal: { flex: 1.5, textAlign: "right" },
  thText: {
    fontSize: 8.5,
    fontWeight: "bold",
    color: "#171717",
  },
  totalsBox: {
    alignSelf: "flex-end",
    width: 220,
    gap: 4,
    marginBottom: 22,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 9.5,
    color: "#404040",
  },
  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1.5,
    borderTopColor: "#171717",
    paddingTop: 6,
    marginTop: 4,
    fontSize: 12,
    fontWeight: "bold",
    color: "#171717",
  },
  notesBox: {
    borderTopWidth: 0.75,
    borderTopColor: "#e5e5e5",
    paddingTop: 12,
    marginTop: 8,
  },
  footer: {
    position: "absolute",
    bottom: 22,
    left: 42,
    right: 42,
    borderTopWidth: 0.5,
    borderTopColor: "#d4d4d4",
    paddingTop: 6,
    textAlign: "center",
    fontSize: 7.5,
    color: "#737373",
  },
});

function bufferToImageSrc(buf: Buffer): string {
  const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const mime = isJpeg ? "image/jpeg" : "image/png";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export async function generateInvoicePdfBuffer(options: {
  invoice: Invoice;
  profile: CompanyProfile | null;
  logoBuffer?: Buffer | null;
}): Promise<Buffer> {
  const { invoice, profile, logoBuffer } = options;
  const companyName = profile?.legal_name || "Prismeton";
  const statusLabel = (INVOICE_STATUS_LABELS[invoice.status]?.label ?? invoice.status).toUpperCase();

  const docElement = (
    <Document title={`Factura ${invoice.invoice_number}`} author={companyName}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={{ maxWidth: "60%" }}>
            {logoBuffer && (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={bufferToImageSrc(logoBuffer)} style={styles.logo} />
            )}
            <Text style={styles.companyName}>{companyName}</Text>
            {profile?.tax_id ? <Text style={styles.muted}>ID Fiscal: {profile.tax_id}</Text> : null}
            {profile?.address ? <Text style={styles.muted}>{profile.address}</Text> : null}
            {profile?.email ? <Text style={styles.muted}>{profile.email}</Text> : null}
            {profile?.phone ? <Text style={styles.muted}>{profile.phone}</Text> : null}
          </View>

          <View>
            <Text style={styles.invoiceLabel}>FACTURA</Text>
            <Text style={styles.invoiceNumber}>{invoice.invoice_number}</Text>
            <Text style={styles.statusBadge}>{statusLabel}</Text>
          </View>
        </View>

        <View style={styles.infoGrid}>
          <View style={styles.infoCol}>
            <Text style={styles.sectionLabel}>FACTURAR A</Text>
            <Text style={styles.clientName}>
              {invoice.client_company || invoice.client_name || "Cliente"}
            </Text>
            {invoice.client_company && invoice.client_name ? (
              <Text style={styles.muted}>{invoice.client_name}</Text>
            ) : null}
            {invoice.client_tax_id ? (
              <Text style={styles.muted}>ID Fiscal: {invoice.client_tax_id}</Text>
            ) : null}
            {invoice.client_address ? (
              <Text style={styles.muted}>{invoice.client_address}</Text>
            ) : null}
            {invoice.client_email ? (
              <Text style={styles.muted}>{invoice.client_email}</Text>
            ) : null}
          </View>

          <View style={[styles.infoCol, { alignItems: "flex-end" }]}>
            <Text style={styles.sectionLabel}>DETALLES DE EMISIÓN</Text>
            <Text style={styles.muted}>Fecha de emisión: {invoice.issue_date}</Text>
            {invoice.due_date ? (
              <Text style={styles.muted}>Fecha de vencimiento: {invoice.due_date}</Text>
            ) : null}
            <Text style={styles.muted}>Moneda: {invoice.currency}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.thText, styles.colDesc]}>Concepto</Text>
            <Text style={[styles.thText, styles.colQty]}>Cant.</Text>
            <Text style={[styles.thText, styles.colPrice]}>Precio unit.</Text>
            <Text style={[styles.thText, styles.colTotal]}>Importe</Text>
          </View>
          {invoice.items.map((item, idx) => {
            const lineTotal = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
            return (
              <View key={idx} style={styles.tableRow} wrap={false}>
                <Text style={styles.colDesc}>{item.description}</Text>
                <Text style={styles.colQty}>{item.quantity}</Text>
                <Text style={styles.colPrice}>
                  {formatMoney(item.unit_price, invoice.currency)}
                </Text>
                <Text style={styles.colTotal}>
                  {formatMoney(lineTotal, invoice.currency)}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.totalsBox} wrap={false}>
          <View style={styles.totalRow}>
            <Text>Subtotal</Text>
            <Text>{formatMoney(invoice.subtotal, invoice.currency)}</Text>
          </View>
          {Number(invoice.discount_amount) > 0 && (
            <View style={styles.totalRow}>
              <Text>Descuento</Text>
              <Text>-{formatMoney(invoice.discount_amount, invoice.currency)}</Text>
            </View>
          )}
          {Number(invoice.tax_rate) > 0 && (
            <View style={styles.totalRow}>
              <Text>Impuestos ({invoice.tax_rate}%)</Text>
              <Text>{formatMoney(invoice.tax_amount, invoice.currency)}</Text>
            </View>
          )}
          <View style={styles.grandTotalRow}>
            <Text>TOTAL</Text>
            <Text>{formatMoney(invoice.total, invoice.currency)}</Text>
          </View>
        </View>

        {invoice.payment_details ? (
          <View style={styles.notesBox} wrap={false}>
            <Text style={styles.sectionLabel}>DATOS DE PAGO</Text>
            <Text style={styles.muted}>{invoice.payment_details}</Text>
          </View>
        ) : null}

        {invoice.notes ? (
          <View style={styles.notesBox} wrap={false}>
            <Text style={styles.sectionLabel}>NOTAS</Text>
            <Text style={styles.muted}>{invoice.notes}</Text>
          </View>
        ) : null}

        <Text style={styles.footer} fixed>
          {companyName} · Factura {invoice.invoice_number}
          {profile?.website ? ` · ${profile.website}` : ""}
        </Text>
      </Page>
    </Document>
  );

  const uint8 = await renderToBuffer(docElement);
  return Buffer.from(uint8);
}
