"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutTemplate,
  Plus,
  Copy,
  Trash2,
  Edit3,
  FilePlus,
  Loader2,
  X,
  Save,
  AlertCircle,
} from "lucide-react";
import type { Template, TipTapDocument } from "@/types/database";
import { ContractEditor } from "@/components/editor/ContractEditor";
import { SUPPORTED_COUNTRIES, SUPPORTED_LANGUAGES } from "@/lib/templates/jurisdiction";
import { PasswordConfirmModal } from "@/components/layout/PasswordConfirmModal";

const EMPTY_DOC: TipTapDocument = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1, textAlign: "center" },
      content: [{ type: "text", text: "TÍTULO DE LA PLANTILLA" }],
    },
    {
      type: "paragraph",
      content: [{ type: "text", text: "Redacta aquí el contenido base..." }],
    },
  ],
};

export default function TemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{
    id?: string;
    name: string;
    description: string;
    category: string;
    country: string;
    language: string;
    content_json: TipTapDocument;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Error al cargar plantillas.");
      else setTemplates(data.templates ?? []);
    } catch {
      setError("Error de red al cargar plantillas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/templates/${id}/duplicate`, { method: "POST" });
    if (res.ok) {
      await loadTemplates();
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null);

  const handleDelete = (template: Template) => {
    setDeleteTarget(template);
  };

  const handleConfirmDelete = async (password: string): Promise<string | null> => {
    if (!deleteTarget) return null;
    const res = await fetch(`/api/templates/${deleteTarget.id}`, {
      method: "DELETE",
      headers: { "x-confirm-password": encodeURIComponent(password) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return data.error ?? "No se pudo eliminar la plantilla.";
    }
    setTemplates((prev) => prev.filter((t) => t.id !== deleteTarget.id));
    setDeleteTarget(null);
    return null;
  };

  const handleUseTemplate = async (template: Template) => {
    const res = await fetch("/api/contracts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: template.name,
        template_id: template.id,
        country: template.country,
        language: template.language,
      }),
    });
    const data = await res.json();
    if (res.ok && data.contract?.id) {
      router.push(`/contracts/${data.contract.id}`);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const url = editing.id ? `/api/templates/${editing.id}` : "/api/templates";
      const method = editing.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
      if (res.ok) {
        setEditing(null);
        await loadTemplates();
      }
    } finally {
      setSaving(false);
    }
  };

  const filtered = templates.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.category.toLowerCase().includes(search.toLowerCase())
  );

  if (editing) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
            {editing.id ? "Editar plantilla" : "Nueva plantilla"}
          </h1>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium dark:border-neutral-700"
          >
            <X className="h-4 w-4" /> Cancelar
          </button>
        </div>

        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <div className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Nombre *</label>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Categoría</label>
              <input
                type="text"
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Descripción</label>
              <input
                type="text"
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">País base</label>
              <select
                value={editing.country}
                onChange={(e) => setEditing({ ...editing, country: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              >
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Idioma</label>
              <select
                value={editing.language}
                onChange={(e) => setEditing({ ...editing, language: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ContractEditor
            content={editing.content_json}
            pageSize="A4"
            onChange={(doc) => setEditing({ ...editing, content_json: doc })}
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar plantilla
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-900 dark:text-white">
            <LayoutTemplate className="h-6 w-6 text-neutral-900" />
            Plantillas de Contratos
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Usa las plantillas predeterminadas o crea y duplica tus propias versiones.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              name: "Nueva plantilla personalizada",
              description: "",
              category: "general",
              country: "MX",
              language: "es",
              content_json: EMPTY_DOC,
            })
          }
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4" />
          Nueva plantilla
        </button>
      </div>

      <input
        type="text"
        placeholder="Buscar plantilla por nombre o categoría..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-md rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
      />

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-neutral-400 bg-neutral-100 p-3 text-sm text-neutral-900">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-900" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="rounded bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                    {t.category}
                  </span>
                  {t.is_system ? (
                    <span className="rounded bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900">
                      Predeterminada
                    </span>
                  ) : (
                    <span className="rounded bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900">
                      Personalizada
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-neutral-900 dark:text-white">
                  {t.name}
                </h2>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {t.description || "Sin descripción"}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => handleUseTemplate(t)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                >
                  <FilePlus className="h-3.5 w-3.5" /> Usar
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDuplicate(t.id)}
                    title="Duplicar plantilla"
                    className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        id: t.id,
                        name: t.name,
                        description: t.description,
                        category: t.category,
                        country: t.country,
                        language: t.language,
                        content_json: t.content_json,
                      })
                    }
                    title="Editar plantilla"
                    className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(t)}
                    title="Eliminar plantilla"
                    className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <PasswordConfirmModal
        open={deleteTarget !== null}
        title="Eliminar plantilla"
        description={
          deleteTarget
            ? `¿Eliminar definitivamente la plantilla "${deleteTarget.name}"?`
            : ""
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
