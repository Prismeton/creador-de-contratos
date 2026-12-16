"use client";

import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Table as TableIcon,
  FilePlus2,
  Braces,
  Undo2,
  Redo2,
  Hash,
} from "lucide-react";
import { LEGAL_NOTICE_TEXT, type PageSize, type TipTapDocument } from "@/types/database";
import type { SignatureSlot } from "@/lib/signatures/slots";
import { STANDARD_VARIABLES } from "@/lib/variables/engine";
import { VariableExtension } from "./VariableExtension";
import { PageBreakExtension } from "./PageBreakExtension";
import { FontSizeExtension } from "./FontSizeExtension";
import { CoverPageSheet } from "./CoverPageSheet";
import { getPageGeometry } from "./pageLayout";

export interface CoverPageConfig {
  enabled: boolean;
  title: string;
  subtitle?: string;
  companyName: string;
  clientName?: string;
  clientCompany?: string;
  dateText?: string;
  logoUrl?: string | null;
}

interface ContractEditorProps {
  content: TipTapDocument;
  onChange: (doc: TipTapDocument) => void;
  pageSize: PageSize;
  editable?: boolean;
  autoClauseNumbers?: boolean;
  onToggleClauseNumbers?: () => void;
  customVariableKeys?: string[];
  coverPage?: CoverPageConfig;
  title?: string;
  companyName?: string;
  logoUrl?: string | null;
  accentColor?: string;
  includeLegalNotice?: boolean;
  includeSignatures?: boolean;
  signatureSlots?: SignatureSlot[];
}

export function ContractEditor({
  content,
  onChange,
  pageSize,
  editable = true,
  autoClauseNumbers = true,
  onToggleClauseNumbers,
  customVariableKeys = [],
  coverPage,
  title,
  companyName,
  logoUrl,
  accentColor = "#171717",
  includeLegalNotice = true,
  includeSignatures = true,
  signatureSlots = [],
}: ContractEditorProps) {
  const [varMenuOpen, setVarMenuOpen] = useState(false);
  const [varFilter, setVarFilter] = useState("");
  const [newVarName, setNewVarName] = useState("");
  const sheetRef = React.useRef<HTMLDivElement | null>(null);
  const [pageCount, setPageCount] = useState(1);

  const geo = getPageGeometry(pageSize);

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Table.configure({
        resizable: false,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder: "Empieza a redactar el contrato o inserta variables {{...}}...",
      }),
      VariableExtension,
      PageBreakExtension,
      FontSizeExtension,
    ],
    content,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getJSON() as TipTapDocument);
    },
  });

  useEffect(() => {
    if (editor && editor.isEditable !== editable) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const currentJson = JSON.stringify(editor.getJSON());
    const nextJson = JSON.stringify(content);
    if (currentJson !== nextJson) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [editor, content]);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(() => {
      const usableHeight = Math.max(0, el.scrollHeight - geo.marginTopPx - geo.marginBottomPx);
      setPageCount(Math.max(1, Math.ceil(usableHeight / geo.contentHeightPx)));
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [geo.contentHeightPx, geo.marginTopPx, geo.marginBottomPx]);

  if (!editor) {
    return (
      <div className="flex h-96 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <span className="text-sm text-neutral-400">Cargando editor...</span>
      </div>
    );
  }

  const allSuggestions = [
    ...STANDARD_VARIABLES,
    ...customVariableKeys
      .filter((k) => !STANDARD_VARIABLES.some((s) => s.key === k))
      .map((k) => ({ key: k, label: k, category: "contrato" as const })),
  ].filter(
    (v) =>
      v.key.toLowerCase().includes(varFilter.toLowerCase()) ||
      v.label.toLowerCase().includes(varFilter.toLowerCase())
  );

  const insertVariable = (key: string) => {
    const cleanKey = key.trim().replace(/[^a-zA-Z0-9_]/g, "_");
    if (!cleanKey) return;
    editor.chain().focus().insertVariable(cleanKey).run();
    setVarMenuOpen(false);
    setVarFilter("");
    setNewVarName("");
  };

  const ToolbarBtn = ({
    active,
    onClick,
    title,
    children,
  }: {
    active?: boolean;
    onClick: () => void;
    title: string;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      disabled={!editable}
      onClick={onClick}
      title={title}
      className={`rounded-md p-1.5 transition-colors disabled:opacity-40 ${
        active
          ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
          : "text-neutral-700 hover:bg-neutral-200/70 dark:text-neutral-300 dark:hover:bg-neutral-800"
      }`}
    >
      {children}
    </button>
  );

  const currentFontSizeAttr = editor.getAttributes("fontSize")?.size as string | undefined;
  const currentFontSizePx = currentFontSizeAttr
    ? parseInt(currentFontSizeAttr, 10) || 14
    : 14;

  const applyFontSizePx = (px: number) => {
    const clamped = Math.min(72, Math.max(8, px));
    editor.chain().focus().setFontSize(`${clamped}px`).run();
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Barra de herramientas estilo Google Docs */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-0.5 rounded-full border border-neutral-200 bg-[#f0f4f9] px-3 py-1.5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        {/* Control de tamaño de fuente en px estilo Google Docs */}
        <div className="flex items-center gap-0.5 rounded-md border border-neutral-300 bg-white px-1 py-0.5 dark:border-neutral-700 dark:bg-neutral-800">
          <button
            type="button"
            disabled={!editable}
            onClick={() => applyFontSizePx(currentFontSizePx - 1)}
            title="Reducir tamaño (px)"
            className="rounded px-1.5 py-0.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            −
          </button>
          <select
            aria-label="Tamaño de fuente en px"
            disabled={!editable}
            value={currentFontSizePx}
            onChange={(e) => applyFontSizePx(Number(e.target.value))}
            className="bg-transparent px-1 py-0.5 text-center text-xs font-medium text-neutral-900 focus:outline-none disabled:opacity-40 dark:text-neutral-100"
          >
            {[8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 48, 60, 72]
              .concat(
                [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 48, 60, 72].includes(
                  currentFontSizePx
                )
                  ? []
                  : [currentFontSizePx]
              )
              .sort((a, b) => a - b)
              .map((sz) => (
                <option key={sz} value={sz} className="bg-white text-neutral-900">
                  {sz} px
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={!editable}
            onClick={() => applyFontSizePx(currentFontSizePx + 1)}
            title="Aumentar tamaño (px)"
            className="rounded px-1.5 py-0.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            +
          </button>
        </div>

        <div className="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />

        <ToolbarBtn
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Negrita"
        >
          <Bold className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Cursiva"
        >
          <Italic className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive("underline")}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Subrayado"
        >
          <UnderlineIcon className="h-4 w-4" />
        </ToolbarBtn>

        <div className="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />

        <ToolbarBtn
          active={editor.isActive("heading", { level: 1 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          title="Título principal (H1)"
        >
          <Heading1 className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="Cláusula / Sección (H2)"
        >
          <Heading2 className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive("heading", { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          title="Subtítulo (H3)"
        >
          <Heading3 className="h-4 w-4" />
        </ToolbarBtn>

        <div className="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />

        <ToolbarBtn
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Lista con viñetas"
        >
          <List className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Lista numerada"
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarBtn>

        <div className="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />

        <ToolbarBtn
          active={editor.isActive({ textAlign: "left" })}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          title="Alinear a la izquierda"
        >
          <AlignLeft className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive({ textAlign: "center" })}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          title="Centrar"
        >
          <AlignCenter className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive({ textAlign: "right" })}
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          title="Alinear a la derecha"
        >
          <AlignRight className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive({ textAlign: "justify" })}
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
          title="Justificar"
        >
          <AlignJustify className="h-4 w-4" />
        </ToolbarBtn>

        <div className="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />

        <ToolbarBtn
          active={editor.isActive("table")}
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
          title="Insertar tabla 3x3"
        >
          <TableIcon className="h-4 w-4" />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().insertPageBreak().run()}
          title="Insertar salto de página"
        >
          <FilePlus2 className="h-4 w-4" />
        </ToolbarBtn>
        {onToggleClauseNumbers && (
          <ToolbarBtn
            active={autoClauseNumbers}
            onClick={onToggleClauseNumbers}
            title="Numeración automática de cláusulas (H2)"
          >
            <Hash className="h-4 w-4" />
          </ToolbarBtn>
        )}

        <div className="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />

        {/* Botón e inserción de variables */}
        <div className="relative">
          <button
            type="button"
            disabled={!editable}
            onClick={() => setVarMenuOpen(!varMenuOpen)}
            className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            <Braces className="h-3.5 w-3.5" />
            Variable
          </button>

          {varMenuOpen && (
            <div className="absolute left-0 top-10 z-30 w-72 rounded-xl border border-neutral-200 bg-white p-3 shadow-xl dark:border-neutral-700 dark:bg-neutral-900">
              <input
                type="text"
                placeholder="Buscar variable..."
                value={varFilter}
                onChange={(e) => setVarFilter(e.target.value)}
                className="mb-2 w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
              />
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {allSuggestions.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => insertVariable(v.key)}
                    className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {v.label}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                      {`{{${v.key}}}`}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5 border-t border-neutral-200 pt-2 dark:border-neutral-700">
                <input
                  type="text"
                  placeholder="nueva_variable"
                  value={newVarName}
                  onChange={(e) => setNewVarName(e.target.value)}
                  className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                />
                <button
                  type="button"
                  onClick={() => insertVariable(newVarName)}
                  className="rounded bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                >
                  Crear
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-0.5">
          <ToolbarBtn onClick={() => editor.chain().focus().undo().run()} title="Deshacer">
            <Undo2 className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn onClick={() => editor.chain().focus().redo().run()} title="Rehacer">
            <Redo2 className="h-4 w-4" />
          </ToolbarBtn>
        </div>
      </div>

      {/* Contenedor tipo hojas separadas A4 / Carta estilo Google Docs */}
      <div className="flex flex-col items-center gap-6 rounded-xl bg-[#f1f3f4] p-3 sm:p-6 dark:bg-neutral-950">
        {coverPage?.enabled && (
          <CoverPageSheet
            title={coverPage.title}
            subtitle={coverPage.subtitle}
            companyName={coverPage.companyName}
            clientName={coverPage.clientName}
            clientCompany={coverPage.clientCompany}
            dateText={coverPage.dateText}
            pageSize={pageSize}
            logoUrl={coverPage.logoUrl}
          />
        )}

        <div
          ref={sheetRef}
          onClick={(e) => {
            if (!editable) return;
            const target = e.target as HTMLElement;
            if (!target.closest(".ProseMirror")) {
              editor.commands.focus("end");
            }
          }}
          style={{
            maxWidth: `${geo.widthPx}px`,
            minHeight: `${geo.heightPx}px`,
            paddingTop: `${geo.marginTopPx}px`,
            paddingBottom: `${geo.marginBottomPx}px`,
          }}
          className="relative w-full cursor-text border border-neutral-200 bg-white px-7 text-neutral-900 shadow-[0_1px_3px_rgba(0,0,0,0.12)] transition-all sm:px-[56px]"
        >
          {/* Guías de salto de página sin tapar el texto editable */}
          {Array.from({ length: Math.max(0, pageCount - 1) }).map((_, idx) => {
            const topPx = geo.marginTopPx + (idx + 1) * geo.contentHeightPx;
            const pageNum = idx + 2 + (coverPage?.enabled ? 1 : 0);
            return (
              <div
                key={idx}
                aria-hidden="true"
                style={{ top: `${topPx}px` }}
                className="pointer-events-none absolute left-0 right-0 z-10 border-t border-dashed border-neutral-300"
              >
                <span className="absolute right-2 -top-2.5 rounded bg-neutral-100 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-neutral-500 ring-1 ring-neutral-200">
                  Página {pageNum}
                </span>
              </div>
            );
          })}

          {/* Encabezado en tiempo real igual a la vista previa y PDF */}
          {title && (
            <div
              className="mb-7 flex select-none items-center justify-between border-b-2 pb-4"
              style={{ borderColor: accentColor }}
            >
              <div>
                <h1 className="text-xl font-bold text-neutral-900">{title}</h1>
                <p className="text-xs text-neutral-500">
                  {companyName || "Prismeton"}
                </p>
              </div>
              {logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Logo" className="h-12 max-w-[140px] object-contain" />
              )}
            </div>
          )}

          <EditorContent
            editor={editor}
            className={`contract-prose text-[14px] focus:outline-none [&_.ProseMirror]:min-h-[160px] [&_.ProseMirror]:outline-none ${
              autoClauseNumbers ? "auto-clause-numbers" : ""
            }`}
          />

          {/* Bloque de firmas inmediatamente después del texto (sin huecos) */}
          {includeSignatures && signatureSlots.length > 0 && (
            <div className="mt-10 select-none pt-4">
              <div
                className={`grid gap-8 ${
                  signatureSlots.length === 1
                    ? "mx-auto max-w-xs grid-cols-1"
                    : "grid-cols-2"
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
          )}

          {includeLegalNotice && (
            <footer className="pointer-events-none absolute bottom-5 left-7 right-7 select-none border-t border-neutral-200 pt-2 text-center text-[10px] text-neutral-500 sm:left-[56px] sm:right-[56px]">
              {LEGAL_NOTICE_TEXT}
            </footer>
          )}
        </div>
      </div>
    </div>
  );
}
