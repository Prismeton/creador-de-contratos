import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  LEGAL_NOTICE_TEXT,
  type PageSize,
  type TipTapDocument,
  type TipTapNode,
} from "@/types/database";
import { substituteVariablesInTipTap } from "@/lib/variables/engine";
import { parseSignatureSlots } from "@/lib/signatures/slots";
import type { SignatureWithBuffer } from "@/lib/export/pdf";

interface DocxExportOptions {
  title: string;
  companyName: string;
  content: TipTapDocument;
  variables: Record<string, string>;
  pageSize: PageSize;
  includeLegalNotice: boolean;
  includeCoverPage?: boolean;
  includeSignatures?: boolean;
  autoClauseNumbers?: boolean;
  logoBuffer?: Buffer | null;
  signatures?: SignatureWithBuffer[];
}

const DEFAULT_FONT = "Roboto";
const DEFAULT_HALF_PT = 21; // 10.5pt = 14px
const LINE_SPACING_125 = 300; // 240 * 1.25 (headings)
const LINE_SPACING_135 = 324; // 240 * 1.35 (body)

const NO_CELL_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

function mapAlignment(align: unknown) {
  if (align === "center") return AlignmentType.CENTER;
  if (align === "right") return AlignmentType.RIGHT;
  if (align === "justify") return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function pxToHalfPoints(pxString: unknown, fallbackHalfPt: number): number {
  if (typeof pxString !== "string") return fallbackHalfPt;
  const px = parseFloat(pxString);
  if (!Number.isFinite(px) || px <= 0) return fallbackHalfPt;
  // 1px (96dpi) = 0.75pt = 1.5 half-points
  return Math.max(12, Math.round(px * 1.5));
}

function buildTextRuns(
  nodes: TipTapNode[] | undefined,
  defaultHalfPt = DEFAULT_HALF_PT,
  forceBold = false,
  color?: string
): TextRun[] {
  if (!nodes || nodes.length === 0) {
    return [new TextRun({ text: "", font: DEFAULT_FONT, size: defaultHalfPt })];
  }
  const runs: TextRun[] = [];
  for (const node of nodes) {
    if (node.type === "hardBreak") {
      runs.push(new TextRun({ break: 1 }));
      continue;
    }
    const text = node.text ?? extractText(node);
    const marks = node.marks ?? [];
    const fontSizeMark = marks.find((m) => m.type === "fontSize");
    const size = pxToHalfPoints(fontSizeMark?.attrs?.size, defaultHalfPt);

    runs.push(
      new TextRun({
        text,
        font: DEFAULT_FONT,
        size,
        color: color ?? "171717",
        bold: forceBold || marks.some((m) => m.type === "bold"),
        italics: marks.some((m) => m.type === "italic"),
        underline: marks.some((m) => m.type === "underline") ? {} : undefined,
        strike: marks.some((m) => m.type === "strike"),
      })
    );
  }
  return runs;
}

function extractInlineNodesFromListItem(li: TipTapNode): TipTapNode[] {
  if (!li.content || li.content.length === 0) return [];
  const firstPara = li.content.find((c) => c.type === "paragraph");
  if (firstPara?.content) return firstPara.content;
  return li.content;
}

function extractText(node: TipTapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!node.content) return "";
  return node.content.map(extractText).join("");
}

function detectImageType(buf: Buffer): "png" | "jpg" {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  return "png";
}

export async function generateContractDocxBuffer(options: DocxExportOptions): Promise<Buffer> {
  const resolved = substituteVariablesInTipTap(options.content, options.variables);
  const children: Array<Paragraph | Table> = [];

  if (options.includeCoverPage) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 2200, after: 200 },
        children: [
          new TextRun({
            text: options.companyName.toUpperCase(),
            font: DEFAULT_FONT,
            bold: true,
            size: 18,
            color: "737373",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 240 },
        children: [
          new TextRun({
            text: (options.variables.portada_etiqueta?.trim() || "DOCUMENTO OFICIAL").toUpperCase(),
            font: DEFAULT_FONT,
            bold: true,
            size: 18,
            color: "a3a3a3",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 240 },
        children: [
          new TextRun({
            text: options.title,
            font: DEFAULT_FONT,
            bold: true,
            size: 54,
            color: "171717",
          }),
        ],
      })
    );
    if (options.variables.portada_subtitulo) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 600 },
          children: [
            new TextRun({
              text: options.variables.portada_subtitulo,
              font: DEFAULT_FONT,
              size: 24,
              color: "525252",
            }),
          ],
        })
      );
    }
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 2200, after: 120 },
        children: [
          new TextRun({
            text: `Preparado para: ${
              options.variables.cliente_empresa ||
              options.variables.cliente_nombre ||
              "Cliente"
            }`,
            font: DEFAULT_FONT,
            bold: true,
            size: 21,
            color: "171717",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: `${options.companyName}${
              options.variables.fecha_actual ? ` · ${options.variables.fecha_actual}` : ""
            }`,
            font: DEFAULT_FONT,
            size: 18,
            color: "64748b",
          }),
        ],
      }),
      new Paragraph({ children: [new PageBreak()] })
    );
  }

  // Encabezado del documento igual a Vista Previa y PDF
  const headerBottomBorder = {
    style: BorderStyle.SINGLE,
    size: 12,
    color: "171717",
  };
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        bottom: headerBottomBorder,
        left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: { ...NO_CELL_BORDERS, bottom: headerBottomBorder },
              width: { size: options.logoBuffer ? 72 : 100, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  spacing: { after: 40 },
                  children: [
                    new TextRun({
                      text: options.title,
                      font: DEFAULT_FONT,
                      bold: true,
                      size: 30,
                      color: "171717",
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { after: 140 },
                  children: [
                    new TextRun({
                      text: options.companyName,
                      font: DEFAULT_FONT,
                      size: 18,
                      color: "64748b",
                    }),
                  ],
                }),
              ],
            }),
            ...(options.logoBuffer
              ? [
                  new TableCell({
                    borders: { ...NO_CELL_BORDERS, bottom: headerBottomBorder },
                    width: { size: 28, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        spacing: { after: 100 },
                        children: [
                          new ImageRun({
                            data: options.logoBuffer,
                            transformation: { width: 105, height: 40 },
                            type: detectImageType(options.logoBuffer),
                          }),
                        ],
                      }),
                    ],
                  }),
                ]
              : []),
          ],
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 200 },
      children: [new TextRun({ text: "", size: 2 })],
    })
  );

  let clauseCounter = 0;

  for (const node of resolved.content) {
    const alignment = mapAlignment(node.attrs?.textAlign);

    if (node.type === "heading") {
      const level = Number(node.attrs?.level ?? 2);
      if (level === 1) {
        children.push(
          new Paragraph({
            alignment,
            spacing: { before: 0, after: 0, line: LINE_SPACING_125 },
            children: buildTextRuns(node.content, 32, true),
          })
        );
      } else if (level === 3) {
        children.push(
          new Paragraph({
            alignment,
            spacing: { before: 0, after: 0, line: LINE_SPACING_125 },
            children: buildTextRuns(node.content, 23, true),
          })
        );
      } else {
        clauseCounter += 1;
        const prefix = options.autoClauseNumbers !== false ? `${clauseCounter}. ` : "";
        children.push(
          new Paragraph({
            alignment,
            spacing: { before: 0, after: 0, line: LINE_SPACING_125 },
            children: [
              ...(prefix
                ? [
                    new TextRun({
                      text: prefix,
                      font: DEFAULT_FONT,
                      bold: true,
                      size: 25,
                      color: "171717",
                    }),
                  ]
                : []),
              ...buildTextRuns(node.content, 25, true),
            ],
          })
        );
      }
    } else if (node.type === "paragraph") {
      children.push(
        new Paragraph({
          alignment,
          spacing: { before: 0, after: 0, line: LINE_SPACING_135 },
          children: buildTextRuns(node.content, DEFAULT_HALF_PT),
        })
      );
    } else if (node.type === "bulletList") {
      const items = node.content ?? [];
      items.forEach((li) => {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: {
              before: 0,
              after: 0,
              line: LINE_SPACING_135,
            },
            children: buildTextRuns(extractInlineNodesFromListItem(li), DEFAULT_HALF_PT),
          })
        );
      });
    } else if (node.type === "orderedList") {
      const items = node.content ?? [];
      items.forEach((li, idx) => {
        children.push(
          new Paragraph({
            spacing: {
              before: 0,
              after: 0,
              line: LINE_SPACING_135,
            },
            indent: { left: 360 },
            children: [
              new TextRun({
                text: `${idx + 1}. `,
                font: DEFAULT_FONT,
                bold: true,
                size: DEFAULT_HALF_PT,
              }),
              ...buildTextRuns(extractInlineNodesFromListItem(li), DEFAULT_HALF_PT),
            ],
          })
        );
      });
    } else if (node.type === "blockquote") {
      children.push(
        new Paragraph({
          alignment,
          indent: { left: 360 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 12, color: "94a3b8" },
          },
          spacing: { before: 80, after: 80, line: LINE_SPACING_135 },
          children: buildTextRuns(
            extractInlineNodesFromListItem(node),
            DEFAULT_HALF_PT,
            false,
            "475569"
          ),
        })
      );
    } else if (node.type === "horizontalRule") {
      children.push(
        new Paragraph({
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: "cbd5e1" },
          },
          spacing: { before: 100, after: 100 },
          children: [new TextRun("")],
        })
      );
    } else if (node.type === "table") {
      const rows = (node.content ?? []).map(
        (row) =>
          new TableRow({
            children: (row.content ?? []).map(
              (cell) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      spacing: { before: 40, after: 40 },
                      children: buildTextRuns(
                        extractInlineNodesFromListItem(cell),
                        19,
                        cell.type === "tableHeader"
                      ),
                    }),
                  ],
                })
            ),
          })
      );
      if (rows.length > 0) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          })
        );
      }
    } else if (node.type === "pageBreak") {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  // Bloque de firmas dinámico (mismo diseño que Vista Previa y PDF)
  const slots =
    options.includeSignatures !== false
      ? parseSignatureSlots(options.variables, options.companyName)
      : [];

  if (slots.length > 0) {
    const clientSig = options.signatures?.find((s) => s.signer_role === "client");
    const adminSig = options.signatures?.find((s) => s.signer_role === "admin");

    children.push(
      new Paragraph({ spacing: { before: 360 }, children: [new TextRun("")] })
    );

    const rows: TableRow[] = [];
    for (let i = 0; i < slots.length; i += 2) {
      const pair = slots.slice(i, i + 2);
      const cells = pair.map((slot) => {
        const matchedSig =
          slot.binding === "client"
            ? clientSig
            : slot.binding === "admin"
            ? adminSig
            : undefined;
        const displayName = matchedSig?.signer_name || slot.name;

        const cellParagraphs: Paragraph[] = [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 60 },
            children: [
              new TextRun({
                text: displayName,
                font: DEFAULT_FONT,
                bold: true,
                size: 19,
                color: "171717",
              }),
            ],
          }),
        ];

        if (matchedSig?.imageBuffer) {
          cellParagraphs.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 40 },
              children: [
                new ImageRun({
                  data: matchedSig.imageBuffer,
                  transformation: { width: 120, height: 42 },
                  type: detectImageType(matchedSig.imageBuffer),
                }),
              ],
            })
          );
        } else {
          cellParagraphs.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 420, after: 40 },
              children: [new TextRun("")],
            })
          );
        }

        cellParagraphs.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            border: {
              top: { style: BorderStyle.SINGLE, size: 6, color: "94a3b8" },
            },
            spacing: { before: 40, after: 40 },
            children: [
              new TextRun({
                text: slot.role,
                font: DEFAULT_FONT,
                size: 17,
                color: "64748b",
              }),
            ],
          })
        );

        if (matchedSig) {
          cellParagraphs.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `FIRMADO · ${new Date(matchedSig.signed_at_utc)
                    .toISOString()
                    .slice(0, 16)
                    .replace("T", " ")} UTC`,
                  font: DEFAULT_FONT,
                  bold: true,
                  size: 14,
                  color: "047857",
                }),
              ],
            })
          );
        }

        return new TableCell({
          borders: NO_CELL_BORDERS,
          width: { size: pair.length === 1 ? 100 : 50, type: WidthType.PERCENTAGE },
          children: cellParagraphs,
        });
      });

      if (pair.length === 1 && slots.length > 1) {
        cells.push(
          new TableCell({
            borders: NO_CELL_BORDERS,
            width: { size: 50, type: WidthType.PERCENTAGE },
            children: [new Paragraph({ children: [new TextRun("")] })],
          })
        );
      }

      rows.push(new TableRow({ children: cells }));
    }

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        },
        rows,
      })
    );
  }

  const doc = new Document({
    title: options.title,
    creator: options.companyName,
    sections: [
      {
        properties: {
          page: {
            size:
              options.pageSize === "A4"
                ? { width: 11906, height: 16838 }
                : { width: 12240, height: 15840 },
            margin: {
              top: 840, // 42pt (56px) igual al PDF y Editor
              bottom: 960, // 48pt (64px)
              left: 840, // 42pt (56px)
              right: 840, // 42pt (56px)
            },
          },
        },
        footers: options.includeLegalNotice
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: LEGAL_NOTICE_TEXT,
                        font: DEFAULT_FONT,
                        size: 15,
                        color: "64748b",
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}
