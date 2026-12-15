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
import type { PageSize, TipTapDocument } from "@/types/database";
import { STANDARD_VARIABLES } from "@/lib/variables/engine";
import { VariableExtension } from "./VariableExtension";
import { PageBreakExtension } from "./PageBreakExtension";

interface ContractEditorProps {
  content: TipTapDocument;
  onChange: (doc: TipTapDocument) => void;
  pageSize: PageSize;
  editable?: boolean;
  autoClauseNumbers?: boolean;
  onToggleClauseNumbers?: () => void;
  customVariableKeys?: string[];
}

export function ContractEditor({
  content,
  onChange,
  pageSize,
  editable = true,
  autoClauseNumbers = true,
  onToggleClauseNumbers,
  customVariableKeys = [],
}: ContractEditorProps) {
  const [varMenuOpen, setVarMenuOpen] = useState(false);
  const [varFilter, setVarFilter] = useState("");
  const [newVarName, setNewVarName] = useState("");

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

  if (!editor) {
    return (
      <div className="flex h-96 items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <span className="text-sm text-slate-400">Cargando editor...</span>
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
      className={`rounded p-1.5 transition-colors disabled:opacity-40 ${
        active
          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Barra de herramientas */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900">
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

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />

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

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />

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

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />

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

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />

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

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />

        {/* Botón e inserción de variables */}
        <div className="relative">
          <button
            type="button"
            disabled={!editable}
            onClick={() => setVarMenuOpen(!varMenuOpen)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-40 dark:bg-blue-950/60 dark:text-blue-300"
          >
            <Braces className="h-3.5 w-3.5" />
            Variable
          </button>

          {varMenuOpen && (
            <div className="absolute left-0 top-10 z-30 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <input
                type="text"
                placeholder="Buscar variable..."
                value={varFilter}
                onChange={(e) => setVarFilter(e.target.value)}
                className="mb-2 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {allSuggestions.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => insertVariable(v.key)}
                    className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {v.label}
                    </span>
                    <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                      {`{{${v.key}}}`}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5 border-t border-slate-200 pt-2 dark:border-slate-700">
                <input
                  type="text"
                  placeholder="nueva_variable"
                  value={newVarName}
                  onChange={(e) => setNewVarName(e.target.value)}
                  className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => insertVariable(newVarName)}
                  className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Crear
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-1">
          <ToolbarBtn onClick={() => editor.chain().focus().undo().run()} title="Deshacer">
            <Undo2 className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn onClick={() => editor.chain().focus().redo().run()} title="Rehacer">
            <Redo2 className="h-4 w-4" />
          </ToolbarBtn>
        </div>
      </div>

      {/* Contenedor tipo hoja A4 / Carta */}
      <div className="flex justify-center rounded-xl bg-slate-200/70 p-4 sm:p-8 dark:bg-slate-900/60">
        <div
          className={`w-full bg-white text-slate-900 shadow-lg transition-all ${
            pageSize === "A4" ? "max-w-[794px] min-h-[1123px]" : "max-w-[816px] min-h-[1056px]"
          } px-8 py-10 sm:px-14 sm:py-14`}
        >
          <EditorContent
            editor={editor}
            className={`contract-prose focus:outline-none [&_.ProseMirror]:min-h-[850px] [&_.ProseMirror]:outline-none ${
              autoClauseNumbers ? "auto-clause-numbers" : ""
            }`}
          />
        </div>
      </div>
    </div>
  );
}
