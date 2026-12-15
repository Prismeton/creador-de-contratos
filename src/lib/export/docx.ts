import {
  AlignmentType,
  Document,
  Footer,
  HeadingLevel,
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

interface DocxExportOptions {
  title: string;
  companyName: string;
  content: TipTapDocument;
  variables: Record<string, string>;
  pageSize: PageSize;
  includeLegalNotice: boolean;
  includeCoverPage?: boolean;
  autoClauseNumbers?: boolean;
  logoBuffer?: Buffer | null;
}

function mapAlignment(align: unknown) {
  if (align === "center") return AlignmentType.CENTER;
  if (align === "right") return AlignmentType.RIGHT;
  if (align === "justify") return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function buildTextRuns(nodes: TipTapNode[] | undefined): TextRun[] {
  if (!nodes || nodes.length === 0) return [new TextRun("")];
  const runs: TextRun[] = [];
  for (const node of nodes) {
    if (node.type === "hardBreak") {
      runs.push(new TextRun({ break: 1 }));
      continue;
    }
    const text = node.text ?? "";
    const marks = node.marks ?? [];
    runs.push(
      new TextRun({
        text,
        bold: marks.some((m) => m.type === "bold"),
        italics: marks.some((m) => m.type === "italic"),
        underline: marks.some((m) => m.type === "underline") ? {} : undefined,
        strike: marks.some((m) => m.type === "strike"),
      })
    );
  }
  return runs;
}

function extractText(node: TipTapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!node.content) return "";
  return node.content.map(extractText).join("");
}

export async function generateContractDocxBuffer(options: DocxExportOptions): Promise<Buffer> {
  const resolved = substituteVariablesInTipTap(options.content, options.variables);
  const children: Array<Paragraph | Table> = [];

  if (options.includeCoverPage) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 2400, after: 200 },
        children: [
          new TextRun({
            text: options.companyName.toUpperCase(),
            size: 20,
            color: "64748b",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 240 },
        children: [
          new TextRun({
            text: options.title,
            bold: true,
            size: 48,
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
              size: 26,
              color: "475569",
            }),
          ],
        })
      );
    }
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 2000, after: 120 },
        children: [
          new TextRun({
            text: `Preparado para: ${
              options.variables.cliente_empresa ||
              options.variables.cliente_nombre ||
              "Cliente"
            }`,
            bold: true,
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
            color: "64748b",
          }),
        ],
      }),
      new Paragraph({ children: [new PageBreak()] })
    );
  }

  if (options.logoBuffer) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [
          new ImageRun({
            data: options.logoBuffer,
            transformation: { width: 120, height: 48 },
            type: "png",
          }),
        ],
      })
    );
  }

  let clauseCounter = 0;

  for (const node of resolved.content) {
    const alignment = mapAlignment(node.attrs?.textAlign);

    if (node.type === "heading") {
      const level = Number(node.attrs?.level ?? 2);
      if (level === 1) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment,
            spacing: { before: 160, after: 160 },
            children: buildTextRuns(node.content),
          })
        );
      } else if (level === 3) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            alignment,
            spacing: { before: 140, after: 80 },
            children: buildTextRuns(node.content),
          })
        );
      } else {
        clauseCounter += 1;
        const prefix = options.autoClauseNumbers !== false ? `${clauseCounter}. ` : "";
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            alignment,
            spacing: { before: 200, after: 100 },
            children: [new TextRun({ text: prefix, bold: true }), ...buildTextRuns(node.content)],
          })
        );
      }
    } else if (node.type === "paragraph") {
      children.push(
        new Paragraph({
          alignment,
          spacing: { after: 120 },
          children: buildTextRuns(node.content),
        })
      );
    } else if (node.type === "bulletList") {
      for (const li of node.content ?? []) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun(extractText(li))],
          })
        );
      }
    } else if (node.type === "orderedList") {
      (node.content ?? []).forEach((li, idx) => {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [new TextRun({ text: `${idx + 1}. ` }), new TextRun(extractText(li))],
          })
        );
      });
    } else if (node.type === "table") {
      const rows = (node.content ?? []).map(
        (row) =>
          new TableRow({
            children: (row.content ?? []).map(
              (cell) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: extractText(cell),
                          bold: cell.type === "tableHeader",
                        }),
                      ],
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

  // Bloque de firmas al final
  children.push(
    new Paragraph({ spacing: { before: 400 }, children: [new TextRun("")] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: "__________________________\n", break: 1 }),
                    new TextRun({
                      text: options.variables.cliente_nombre || "El Cliente",
                      bold: true,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: "__________________________\n", break: 1 }),
                    new TextRun({
                      text: options.variables.empresa_representante || options.companyName,
                      bold: true,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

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
                        size: 16,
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

  return Buffer.from(await Packer.toBuffer(doc));
}
