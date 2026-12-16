"use client";

import React from "react";
import type { PageSize } from "@/types/database";
import { getPageGeometry } from "./pageLayout";

interface CoverPageSheetProps {
  title: string;
  subtitle?: string;
  label?: string;
  companyName: string;
  clientName?: string;
  clientCompany?: string;
  dateText?: string;
  pageSize: PageSize;
  logoUrl?: string | null;
}

/**
 * Hoja exclusiva de Portada (Página 1) estilo documento editorial en blanco y negro.
 */
export function CoverPageSheet({
  title,
  subtitle,
  label,
  companyName,
  clientName,
  clientCompany,
  dateText,
  pageSize,
  logoUrl,
}: CoverPageSheetProps) {
  const geo = getPageGeometry(pageSize);

  return (
    <div
      style={{
        maxWidth: `${geo.widthPx}px`,
        minHeight: `${geo.heightPx}px`,
        paddingTop: `${geo.marginTopPx}px`,
        paddingBottom: `${geo.marginBottomPx}px`,
      }}
      className="contract-sheet flex w-full flex-col justify-between border border-neutral-200 bg-white px-7 text-neutral-900 shadow-[0_1px_3px_rgba(0,0,0,0.12)] sm:px-[56px]"
    >
      {/* Cabecera de portada */}
      <div className="flex items-center justify-between border-b border-neutral-200 pb-6">
        <span className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
          {companyName}
        </span>
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Logo" className="h-12 max-w-[160px] object-contain" />
        )}
      </div>

      {/* Título central */}
      <div className="my-auto py-16 text-center">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-400">
          {label?.trim() || "Documento Contractual"}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
          {title || "Contrato"}
        </h1>
        {subtitle && (
          <p className="mx-auto mt-4 max-w-lg text-base text-neutral-600">
            {subtitle}
          </p>
        )}
        <div className="mx-auto mt-8 h-0.5 w-16 bg-neutral-900" />
      </div>

      {/* Pie de portada con partes y fecha */}
      <div className="grid gap-6 border-t border-neutral-200 pt-8 text-xs sm:grid-cols-2">
        <div>
          <p className="font-semibold uppercase tracking-wider text-neutral-400">
            Preparado para
          </p>
          <p className="mt-1 text-sm font-semibold text-neutral-900">
            {clientCompany || clientName || "Cliente"}
          </p>
          {clientCompany && clientName && (
            <p className="text-neutral-600">{clientName}</p>
          )}
        </div>
        <div className="sm:text-right">
          <p className="font-semibold uppercase tracking-wider text-neutral-400">
            Emitido por
          </p>
          <p className="mt-1 text-sm font-semibold text-neutral-900">{companyName}</p>
          {dateText && <p className="text-neutral-500">{dateText}</p>}
        </div>
      </div>
    </div>
  );
}
