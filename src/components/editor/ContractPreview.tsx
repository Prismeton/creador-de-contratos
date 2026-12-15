"use client";

import React from "react";
import {
  LEGAL_NOTICE_TEXT,
  type BrandSettings,
  type ContractTheme,
  type PageSize,
  type TipTapDocument,
  type TipTapNode,
} from "@/types/database";
import { substituteVariablesInTipTap } from "@/lib/variables/engine";
import { CoverPageSheet } from "./CoverPageSheet";

interface ContractPreviewProps {
  title: string;
  content: TipTapDocument;
  variables: Record<string, string>;
  pageSize: PageSize;
  theme: ContractTheme;
  includeLegalNotice: boolean;
  includeCoverPage?: boolean;
  autoClauseNumbers?: boolean;
  logoUrl?: string | null;
  brandSettings?: BrandSettings;
}

function renderInlineMarks(node: TipTapNode, key: number): React.ReactNode {
  let el: React.ReactNode = node.text ?? "";
  if (node.marks) {
    for (const mark of node.marks) {
      if (mark.type === "bold") el = <strong>{el}</strong>;
      else if (mark.type === "italic") el = <em>{el}</em>;
      else if (mark.type === "underline") el = <u>{el}</u>;
      else if (mark.type === "strike") el = <s>{el}</s>;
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
      return <div key={key} className="contract-page-break" />;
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
  autoClauseNumbers = true,
  logoUrl,
  brandSettings,
}: ContractPreviewProps) {
  const resolved = substituteVariablesInTipTap(content, variables);
  const accentColor =
    theme === "prismeton"
      ? brandSettings?.accentColor ?? "#171717"
      : theme === "modern"
      ? "#262626"
      : "#171717";

  return (
    <div className="flex flex-col items-center gap-6 rounded-xl bg-[#f1f3f4] p-4 sm:p-10 dark:bg-neutral-950">
      {includeCoverPage && (
        <CoverPageSheet
          title={title}
          subtitle={variables.portada_subtitulo}
          companyName={variables.empresa_nombre || "Prismeton"}
          clientName={variables.cliente_nombre}
          clientCompany={variables.cliente_empresa}
          dateText={variables.fecha_actual}
          pageSize={pageSize}
          logoUrl={logoUrl}
        />
      )}

      <div
        className={`flex w-full flex-col justify-between border border-neutral-200 bg-white text-neutral-900 shadow-[0_1px_3px_rgba(0,0,0,0.12)] ${
          pageSize === "A4" ? "max-w-[816px] min-h-[1123px]" : "max-w-[816px] min-h-[1056px]"
        } px-10 py-12 sm:px-16 sm:py-16`}
      >
        <div>
          {/* Encabezado de documento */}
          <div
            className="mb-8 flex items-center justify-between border-b-2 pb-4"
            style={{ borderColor: accentColor }}
          >
            <div>
              <h1 className="text-xl font-bold text-neutral-900">{title}</h1>
              <p className="text-xs text-neutral-500">
                {variables.empresa_nombre || "Prismeton"} · Vista previa
              </p>
            </div>
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="Logo" className="h-12 max-w-[140px] object-contain" />
            )}
          </div>

          <div
            className={`contract-prose ${
              autoClauseNumbers ? "auto-clause-numbers" : ""
            }`}
          >
            {renderNode(resolved, 0)}
          </div>
        </div>

        {/* Pie legal */}
        {includeLegalNotice && (
          <footer className="mt-12 border-t border-neutral-200 pt-4 text-center text-[11px] text-neutral-500">
            {LEGAL_NOTICE_TEXT}
          </footer>
        )}
      </div>
    </div>
  );
}
