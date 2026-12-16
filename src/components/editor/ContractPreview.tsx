"use client";

import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  LEGAL_NOTICE_TEXT,
  type BrandSettings,
  type ContractTheme,
  type PageSize,
  type TipTapDocument,
  type TipTapNode,
} from "@/types/database";
import { substituteVariablesInTipTap } from "@/lib/variables/engine";
import { parseSignatureSlots } from "@/lib/signatures/slots";
import { CoverPageSheet } from "./CoverPageSheet";
import { getPageGeometry } from "./pageLayout";

interface ContractPreviewProps {
  title: string;
  content: TipTapDocument;
  variables: Record<string, string>;
  pageSize: PageSize;
  theme: ContractTheme;
  includeLegalNotice: boolean;
  includeCoverPage?: boolean;
  includeSignatures?: boolean;
  autoClauseNumbers?: boolean;
  logoUrl?: string | null;
  brandSettings?: BrandSettings;
}

interface PageSlice {
  showHeader: boolean;
  blockIndices: number[];
  startClauseCount: number;
  showSignatures: boolean;
}

function renderInlineMarks(node: TipTapNode, key: number): React.ReactNode {
  let el: React.ReactNode = node.text ?? "";
  if (node.marks) {
    for (const mark of node.marks) {
      if (mark.type === "bold") el = <strong>{el}</strong>;
      else if (mark.type === "italic") el = <em>{el}</em>;
      else if (mark.type === "underline") el = <u>{el}</u>;
      else if (mark.type === "strike") el = <s>{el}</s>;
      else if (mark.type === "fontSize" && typeof mark.attrs?.size === "string") {
        el = <span style={{ fontSize: mark.attrs.size }}>{el}</span>;
      }
    }
  }
  return <React.Fragment key={key}>{el}</React.Fragment>;
}

function renderNode(node: TipTapNode, key: number): React.ReactNode {
  const children = node.content?.map((child, idx) => renderNode(child, idx));
  const align = node.attrs?.textAlign as React.CSSProperties["textAlign"] | undefined;
  const style: React.CSSProperties = align ? { textAlign: align } : {};

  switch (node.type) {
    case "doc":
      return <>{children}</>;
    case "paragraph":
      return (
        <p key={key} style={style}>
          {children && children.length > 0 ? children : <br />}
        </p>
      );
    case "text":
      return renderInlineMarks(node, key);
    case "heading": {
      const level = Number(node.attrs?.level ?? 2);
      if (level === 1) return <h1 key={key} style={style}>{children}</h1>;
      if (level === 3) return <h3 key={key} style={style}>{children}</h3>;
      return <h2 key={key} style={style}>{children}</h2>;
    }
    case "bulletList":
      return <ul key={key}>{children}</ul>;
    case "orderedList":
      return <ol key={key}>{children}</ol>;
    case "listItem":
      return <li key={key}>{children}</li>;
    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>;
    case "horizontalRule":
      return <hr key={key} className="my-4 border-neutral-300" />;
    case "hardBreak":
      return <br key={key} />;
    case "pageBreak":
      return null;
    case "table":
      return (
        <table key={key}>
          <tbody>{children}</tbody>
        </table>
      );
    case "tableRow":
      return <tr key={key}>{children}</tr>;
    case "tableHeader":
      return <th key={key}>{children}</th>;
    case "tableCell":
      return <td key={key}>{children}</td>;
    default:
      return <React.Fragment key={key}>{children}</React.Fragment>;
  }
}

export function ContractPreview({
  title,
  content,
  variables,
  pageSize,
  theme,
  includeLegalNotice,
  includeCoverPage = false,
  includeSignatures = true,
  autoClauseNumbers = true,
  logoUrl,
  brandSettings,
}: ContractPreviewProps) {
  const resolved = useMemo(
    () => substituteVariablesInTipTap(content, variables),
    [content, variables]
  );
  const blocks = useMemo(() => resolved.content ?? [], [resolved]);
  const geo = useMemo(() => getPageGeometry(pageSize), [pageSize]);

  const measureContainerRef = useRef<HTMLDivElement | null>(null);
  const measureHeaderRef = useRef<HTMLDivElement | null>(null);
  const measureSigRef = useRef<HTMLDivElement | null>(null);

  const [pages, setPages] = useState<PageSlice[]>(() => [
    {
      showHeader: true,
      blockIndices: blocks
        .map((b, i) => (b.type === "pageBreak" ? -1 : i))
        .filter((i) => i >= 0),
      startClauseCount: 0,
      showSignatures: true,
    },
  ]);

  const accentColor =
    theme === "prismeton"
      ? brandSettings?.accentColor ?? "#171717"
      : theme === "modern"
      ? "#262626"
      : "#171717";

  const recomputePages = useCallback(() => {
    const container = measureContainerRef.current;
    if (!container) return;

    const headerEl = measureHeaderRef.current;
    const sigEl = measureSigRef.current;
    const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 0;
    const sigHeight = sigEl ? sigEl.getBoundingClientRect().height : 0;

    const blockEls = new Map<number, number>();
    container.querySelectorAll<HTMLElement>("[data-measure-block]").forEach((el) => {
      const idx = Number(el.dataset.measureBlock);
      if (!Number.isNaN(idx)) {
        blockEls.set(idx, el.getBoundingClientRect().height);
      }
    });

    const maxH = geo.contentHeightPx;
    const result: PageSlice[] = [];

    let currentBlocks: number[] = [];
    let currentShowHeader = true;
    let usedH = headerHeight;
    let clauseCount = 0;
    let pageStartClause = 0;

    const pushCurrentPage = (withSignatures = false) => {
      result.push({
        showHeader: currentShowHeader,
        blockIndices: currentBlocks,
        startClauseCount: pageStartClause,
        showSignatures: withSignatures,
      });
      currentBlocks = [];
      currentShowHeader = false;
      usedH = 0;
      pageStartClause = clauseCount;
    };

    for (let i = 0; i < blocks.length; i++) {
      const node = blocks[i];

      if (node.type === "pageBreak") {
        pushCurrentPage(false);
        continue;
      }

      const h = blockEls.get(i) ?? 0;

      if (usedH + h > maxH && currentBlocks.length > 0) {
        pushCurrentPage(false);
      }

      currentBlocks.push(i);
      usedH += h;

      if (node.type === "heading" && Number(node.attrs?.level ?? 2) === 2) {
        clauseCount += 1;
      }
    }

    if (usedH + sigHeight > maxH && currentBlocks.length > 0) {
      pushCurrentPage(false);
      result.push({
        showHeader: false,
        blockIndices: [],
        startClauseCount: clauseCount,
        showSignatures: true,
      });
    } else {
      pushCurrentPage(true);
    }

    if (result.length === 0) {
      result.push({
        showHeader: true,
        blockIndices: [],
        startClauseCount: 0,
        showSignatures: true,
      });
    }

    setPages(result);
  }, [blocks, geo.contentHeightPx]);

  useLayoutEffect(() => {
    recomputePages();
  }, [
    recomputePages,
    title,
    logoUrl,
    includeLegalNotice,
    includeSignatures,
    autoClauseNumbers,
    variables,
  ]);

  const totalPages = pages.length + (includeCoverPage ? 1 : 0);

  const headerJsx = (
    <div
      className="mb-7 flex items-center justify-between border-b-2 pb-4"
      style={{ borderColor: accentColor }}
    >
      <div>
        <h1 className="text-xl font-bold text-neutral-900">{title}</h1>
        <p className="text-xs text-neutral-500">
          {variables.empresa_nombre || "Prismeton"}
        </p>
      </div>
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="Logo" className="h-12 max-w-[140px] object-contain" />
      )}
    </div>
  );

  const signatureSlots = useMemo(
    () =>
      includeSignatures
        ? parseSignatureSlots(variables, variables.empresa_nombre || "Prismeton")
        : [],
    [includeSignatures, variables]
  );

  const signaturesJsx =
    signatureSlots.length > 0 ? (
      <div className="mt-10 pt-6">
        <div
          className={`grid gap-8 ${
            signatureSlots.length === 1 ? "mx-auto max-w-xs grid-cols-1" : "grid-cols-2"
          }`}
        >
          {signatureSlots.map((slot) => (
            <div key={slot.id} className="flex flex-col items-center text-center">
              <p className="text-xs font-semibold text-neutral-900">{slot.name}</p>
              <div className="h-12 w-full" aria-hidden="true" />
              <div className="w-full border-t border-neutral-400 pt-1.5">
                <p className="text-[11px] text-neutral-500">{slot.role}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <div className="flex flex-col items-center gap-6 rounded-xl bg-[#f1f3f4] p-3 sm:p-6 dark:bg-neutral-950">
      {/* Contenedor oculto para medir altura real de bloques con ancho exacto imprimible */}
      <div
        ref={measureContainerRef}
        aria-hidden="true"
        style={{ width: `${geo.widthPx - geo.marginXpx * 2}px` }}
        className="pointer-events-none fixed -left-[99999px] top-0 opacity-0"
      >
        <div ref={measureHeaderRef} className="flow-root">
          {headerJsx}
        </div>
        <div
          className={`contract-prose text-[14px] ${
            autoClauseNumbers ? "auto-clause-numbers" : ""
          }`}
        >
          {blocks.map((node, i) =>
            node.type === "pageBreak" ? null : (
              <div key={i} data-measure-block={i} className="flow-root">
                {renderNode(node, i)}
              </div>
            )
          )}
        </div>
        <div ref={measureSigRef} className="flow-root">
          {signaturesJsx}
        </div>
      </div>

      {/* Portada independiente (Página 1) */}
      {includeCoverPage && (
        <CoverPageSheet
          title={title}
          subtitle={variables.portada_subtitulo}
          label={variables.portada_etiqueta}
          companyName={variables.empresa_nombre || "Prismeton"}
          clientName={variables.cliente_nombre}
          clientCompany={variables.cliente_empresa}
          dateText={variables.fecha_actual}
          pageSize={pageSize}
          logoUrl={logoUrl}
        />
      )}

      {/* Hojas paginadas reales con márgenes idénticos al PDF */}
      {pages.map((page, pageIdx) => {
        const pageNumber = pageIdx + 1 + (includeCoverPage ? 1 : 0);
        return (
          <div
            key={pageIdx}
            style={{
              maxWidth: `${geo.widthPx}px`,
              minHeight: `${geo.heightPx}px`,
              paddingTop: `${geo.marginTopPx}px`,
              paddingBottom: `${geo.marginBottomPx}px`,
            }}
            className="contract-sheet relative flex w-full flex-col justify-between border border-neutral-200 bg-white px-7 text-neutral-900 shadow-[0_1px_3px_rgba(0,0,0,0.12)] sm:px-[56px]"
          >
            <div>
              {page.showHeader && headerJsx}

              <div
                style={{
                  counterReset: autoClauseNumbers
                    ? `clause ${page.startClauseCount}`
                    : undefined,
                }}
                className={`contract-prose text-[14px] ${
                  autoClauseNumbers ? "auto-clause-numbers" : ""
                }`}
              >
                {page.blockIndices.map((blockIdx) =>
                  renderNode(blocks[blockIdx], blockIdx)
                )}
              </div>

              {page.showSignatures && signaturesJsx}
            </div>

            {/* Pie de página dentro del margen inferior igual que el PDF */}
            <footer className="absolute bottom-5 left-7 right-7 flex items-center justify-between gap-4 border-t border-neutral-200 pt-2 text-[10px] text-neutral-500 sm:left-[56px] sm:right-[56px]">
              <span className="truncate">
                {includeLegalNotice ? LEGAL_NOTICE_TEXT : variables.empresa_nombre || "Prismeton"}
              </span>
              <span className="shrink-0 font-medium text-neutral-400">
                Página {pageNumber} de {totalPages}
              </span>
            </footer>
          </div>
        );
      })}
    </div>
  );
}
