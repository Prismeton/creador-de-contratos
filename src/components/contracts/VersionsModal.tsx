"use client";

import React, { useEffect, useState } from "react";
import { History, X, RotateCcw, Loader2, GitCompare } from "lucide-react";
import type { Contract, TipTapDocument, TipTapNode } from "@/types/database";

interface ContractVersion {
  id: string;
  version_number: number;
  title: string;
  content_json: TipTapDocument;
  change_summary: string;
  created_at: string;
}

interface VersionsModalProps {
  contract: Contract;
  onClose: () => void;
  onContractUpdated: (updated: Contract) => void;
}

function docToLines(doc: TipTapDocument): string[] {
  const lines: string[] = [];
  function walk(node: TipTapNode) {
    if (node.type === "paragraph" || node.type === "heading") {
      const text = (node.content ?? [])
        .map((c) =>
          c.type === "variable" ? `{{${c.attrs?.name ?? ""}}}` : c.text ?? ""
        )
        .join("")
        .trim();
      if (text) lines.push(text);
    } else if (Array.isArray(node.content)) {
      node.content.forEach(walk);
    }
  }
  walk(doc);
  return lines;
}

export function VersionsModal({
  contract,
  onClose,
  onContractUpdated,
}: VersionsModalProps) {
  const [versions, setVersions] = useState<ContractVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);

  const loadVersions = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/contracts/${contract.id}/versions`);
      const data = await res.json();
      if (res.ok) {
        setVersions(data.versions ?? []);
        if (data.versions?.length > 0 && !selectedId) {
          setSelectedId(data.versions[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVersions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contract.id]);

  const handleSaveSnapshot = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/contracts/${contract.id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          change_summary: summary || "Versión guardada",
          unlock_as_new_version: contract.is_locked,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSummary("");
        if (data.contract) onContractUpdated(data.contract);
        await loadVersions();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (versionId: string) => {
    if (!confirm("¿Restaurar el contenido de esta versión sobre el borrador actual?")) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/contracts/${contract.id}/versions/${versionId}/restore`,
        { method: "POST" }
      );
      const data = await res.json();
      if (res.ok && data.contract) {
        onContractUpdated(data.contract);
        onClose();
      } else {
        alert(data.error ?? "No se pudo restaurar");
      }
    } finally {
      setBusy(false);
    }
  };

  const selectedVersion = versions.find((v) => v.id === selectedId);
  const currentLines = docToLines(contract.content_json);
  const oldLines = selectedVersion ? docToLines(selectedVersion.content_json) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <h2 className="flex items-center gap-2 text-base font-bold text-neutral-900 dark:text-white">
            <History className="h-5 w-5 text-neutral-900" />
            Historial de Versiones (Actual: v{contract.current_version})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-neutral-400 hover:text-neutral-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Crear snapshot */}
        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-5 py-3 dark:border-neutral-800 dark:bg-neutral-800/50">
          <input
            type="text"
            placeholder="Nota del cambio (ej. Ajuste de honorarios)..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveSnapshot}
            className="rounded-lg bg-neutral-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
          >
            {contract.is_locked
              ? "Crear nueva versión editable"
              : "Guardar versión actual"}
          </button>
        </div>

        <div className="grid flex-1 overflow-hidden md:grid-cols-[260px_1fr]">
          {/* Lista de versiones */}
          <div className="overflow-y-auto border-r border-neutral-200 p-3 dark:border-neutral-800">
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-neutral-900" />
              </div>
            ) : versions.length === 0 ? (
              <p className="p-3 text-xs text-neutral-500">
                No hay versiones guardadas todavía.
              </p>
            ) : (
              <div className="space-y-1.5">
                {versions.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                      selectedId === v.id
                        ? "border-neutral-400 bg-neutral-100 dark:bg-neutral-100"
                        : "border-neutral-200 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>v{v.version_number}</span>
                      <span className="font-normal text-[10px] text-neutral-400">
                        {new Date(v.created_at).toLocaleDateString("es-ES")}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-neutral-600 dark:text-neutral-300">
                      {v.change_summary}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Comparador */}
          <div className="flex flex-col overflow-y-auto p-4">
            {selectedVersion ? (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                    <GitCompare className="h-4 w-4 text-neutral-900" />
                    Comparando v{selectedVersion.version_number} vs Borrador actual
                  </div>
                  {!contract.is_locked && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRestore(selectedVersion.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restaurar v
                      {selectedVersion.version_number}
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="mb-2 text-[11px] font-bold uppercase text-neutral-500">
                      v{selectedVersion.version_number} ({selectedVersion.title})
                    </p>
                    <div className="space-y-1.5 text-xs">
                      {oldLines.map((line, i) => {
                        const removed = !currentLines.includes(line);
                        return (
                          <p
                            key={i}
                            className={
                              removed
                                ? "rounded bg-neutral-100 px-1.5 py-0.5 text-red-800 dark:bg-neutral-100 dark:text-neutral-900"
                                : "text-neutral-600 dark:text-neutral-400"
                            }
                          >
                            {line}
                          </p>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="mb-2 text-[11px] font-bold uppercase text-neutral-500">
                      Actual ({contract.title})
                    </p>
                    <div className="space-y-1.5 text-xs">
                      {currentLines.map((line, i) => {
                        const added = !oldLines.includes(line);
                        return (
                          <p
                            key={i}
                            className={
                              added
                                ? "rounded bg-neutral-100 px-1.5 py-0.5 text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900"
                                : "text-neutral-600 dark:text-neutral-400"
                            }
                          >
                            {line}
                          </p>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-neutral-400">
                Selecciona una versión de la izquierda para comparar su contenido.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
