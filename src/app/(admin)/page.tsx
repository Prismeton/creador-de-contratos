"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PlusCircle,
  FileText,
  Loader2,
  Trash2,
  Lock,
  ExternalLink,
  AlertCircle,
  Copy,
  Download,
  Archive,
  ArchiveRestore,
  Search,
  Clock,
  Folder,
  FolderPlus,
  X,
} from "lucide-react";
import type { BrandSettings, Client, ContractStatus, PageSize } from "@/types/database";
import {
  DEFAULT_DOCUMENT_FOLDERS,
  getDocumentAudience,
  getDocumentFolder,
  getDocumentFolders,
} from "@/lib/documents/folders";

interface ContractListItem {
  id: string;
  title: string;
  status: ContractStatus;
  is_archived: boolean;
  page_size: PageSize;
  current_version: number;
  is_locked: boolean;
  updated_at: string;
  variables_values?: Record<string, string>;
  client?: { id: string; name: string; company_name: string } | null;
  signing_links?: Array<{ expires_at: string; revoked_at: string | null }>;
}

const STATUS_LABELS: Record<ContractStatus, { label: string; cls: string }> = {
  draft: {
    label: "Borrador",
    cls: "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
  },
  sent: {
    label: "Enviado",
    cls: "bg-neutral-100 text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900",
  },
  viewed: {
    label: "Visto",
    cls: "bg-neutral-100 text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900",
  },
  client_signed: {
    label: "Pendiente de mi firma",
    cls: "bg-neutral-100 text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900",
  },
  signed: {
    label: "Firmado",
    cls: "bg-neutral-100 text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900",
  },
  rejected: {
    label: "Rechazado",
    cls: "bg-neutral-100 text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900",
  },
  expired: {
    label: "Expirado",
    cls: "bg-neutral-100 text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900",
  },
  cancelled: {
    label: "Cancelado",
    cls: "bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400",
  },
};

function isExpiringSoon(c: ContractListItem): boolean {
  if (!["sent", "viewed"].includes(c.status)) return false;
  const active = (c.signing_links ?? []).find((l) => !l.revoked_at);
  if (!active) return false;
  const hours = (new Date(active.expires_at).getTime() - Date.now()) / (1000 * 60 * 60);
  return hours > 0 && hours <= 48;
}

export default function ContractsDashboardPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState<ContractListItem[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const [audienceFilter, setAudienceFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);

  const [folders, setFolders] = useState<string[]>(DEFAULT_DOCUMENT_FOLDERS);
  const [brandSettings, setBrandSettings] = useState<BrandSettings | null>(null);
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (clientFilter) params.set("clientId", clientFilter);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      if (includeArchived) params.set("includeArchived", "true");

      const res = await fetch(`/api/contracts?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudieron cargar los contratos.");
      } else {
        setContracts(data.contracts ?? []);
      }
    } catch {
      setError("Error de conexión al cargar contratos.");
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, clientFilter, fromDate, toDate, includeArchived]);

  useEffect(() => {
    fetch("/api/clients")
      .then((r) => r.json())
      .then((d) => setClients(d.clients ?? []))
      .catch(() => null);
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.profile?.brand_settings) {
          setBrandSettings(d.profile.brand_settings);
          setFolders(getDocumentFolders(d.profile.brand_settings));
        }
      })
      .catch(() => null);
  }, []);

  const persistFolders = async (nextFolders: string[]) => {
    setFolders(nextFolders);
    const baseBrand: BrandSettings = brandSettings ?? {
      primaryColor: "#171717",
      accentColor: "#171717",
      fontFamily: "Inter",
    };
    const nextBrand = { ...baseBrand, folders: nextFolders };
    setBrandSettings(nextBrand);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand_settings: nextBrand }),
    }).catch(() => null);
  };

  const handleAddFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) return;
    if (!folders.includes(clean)) {
      await persistFolders([...folders, clean]);
    }
    setNewFolderName("");
    setAddingFolder(false);
    setFolderFilter(clean);
  };

  const handleRemoveFolder = async (folder: string) => {
    const next = folders.filter((f) => f !== folder);
    await persistFolders(next);
    if (folderFilter === folder) setFolderFilter("");
  };

  useEffect(() => {
    const t = setTimeout(() => {
      loadContracts();
    }, 250);
    return () => clearTimeout(t);
  }, [loadContracts]);

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este borrador de contrato?")) return;
    const res = await fetch(`/api/contracts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setContracts((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/contracts/${id}/duplicate`, { method: "POST" });
    const data = await res.json();
    if (res.ok && data.contract?.id) {
      router.push(`/contracts/${data.contract.id}`);
    }
  };

  const handleToggleArchive = async (c: ContractListItem) => {
    const res = await fetch(`/api/contracts/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_archived: !c.is_archived }),
    });
    if (res.ok) {
      await loadContracts();
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
            Documentos
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Gestiona borradores, constancias, permisos, contratos, envíos y firmas.
          </p>
        </div>
        <Link
          href="/contracts/new"
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          <PlusCircle className="h-4 w-4" />
          Nuevo documento
        </Link>
      </div>

      {/* Carpetas / Grupos principales (estilo tarjetas grandes) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-white">
            <Folder className="h-4 w-4" /> Carpetas
          </h2>
          {!addingFolder && (
            <button
              type="button"
              onClick={() => setAddingFolder(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800"
            >
              <FolderPlus className="h-3.5 w-3.5" /> Nueva carpeta
            </button>
          )}
        </div>

        {addingFolder && (
          <form
            onSubmit={handleAddFolder}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Nombre de la nueva carpeta (ej. Finiquitos, Permisos...)"
              className="flex-1 min-w-[220px] rounded-lg border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              Crear carpeta
            </button>
            <button
              type="button"
              onClick={() => {
                setAddingFolder(false);
                setNewFolderName("");
              }}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300"
            >
              Cancelar
            </button>
          </form>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          <button
            type="button"
            onClick={() => setFolderFilter("")}
            className={`flex flex-col items-start justify-between rounded-xl border p-4 text-left transition-all ${
              folderFilter === ""
                ? "border-neutral-900 bg-neutral-900 text-white shadow-sm dark:border-white dark:bg-white dark:text-neutral-900"
                : "border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
            }`}
          >
            <Folder className="mb-3 h-6 w-6" />
            <div>
              <p className="text-sm font-semibold">Todos</p>
              <p
                className={`text-xs ${
                  folderFilter === ""
                    ? "text-neutral-300 dark:text-neutral-600"
                    : "text-neutral-500 dark:text-neutral-400"
                }`}
              >
                {contracts.length} {contracts.length === 1 ? "documento" : "documentos"}
              </p>
            </div>
          </button>

          {folders.map((folder) => {
            const count = contracts.filter(
              (c) => getDocumentFolder(c.variables_values) === folder
            ).length;
            const active = folderFilter === folder;
            return (
              <div
                key={folder}
                className={`group relative flex flex-col justify-between rounded-xl border p-4 transition-all ${
                  active
                    ? "border-neutral-900 bg-neutral-900 text-white shadow-sm dark:border-white dark:bg-white dark:text-neutral-900"
                    : "border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                }`}
              >
                <button
                  type="button"
                  title={`Eliminar carpeta ${folder}`}
                  onClick={() => handleRemoveFolder(folder)}
                  className={`absolute right-2.5 top-2.5 rounded p-1 opacity-0 transition-opacity group-hover:opacity-100 ${
                    active
                      ? "text-neutral-300 hover:bg-neutral-800 hover:text-white dark:text-neutral-600"
                      : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFolderFilter(folder)}
                  className="flex flex-1 flex-col items-start justify-between text-left"
                >
                  <Folder className="mb-3 h-6 w-6" />
                  <div>
                    <p className="text-sm font-semibold">{folder}</p>
                    <p
                      className={`text-xs ${
                        active
                          ? "text-neutral-300 dark:text-neutral-600"
                          : "text-neutral-500 dark:text-neutral-400"
                      }`}
                    >
                      {count} {count === 1 ? "documento" : "documentos"}
                    </p>
                  </div>
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setFolderFilter("__none__")}
            className={`flex flex-col items-start justify-between rounded-xl border border-dashed p-4 text-left transition-all ${
              folderFilter === "__none__"
                ? "border-neutral-900 bg-neutral-900 text-white shadow-sm dark:border-white dark:bg-white dark:text-neutral-900"
                : "border-neutral-300 bg-white text-neutral-900 hover:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            }`}
          >
            <FileText className="mb-3 h-6 w-6" />
            <div>
              <p className="text-sm font-semibold">Sin carpeta</p>
              <p
                className={`text-xs ${
                  folderFilter === "__none__"
                    ? "text-neutral-300 dark:text-neutral-600"
                    : "text-neutral-500 dark:text-neutral-400"
                }`}
              >
                Provisional (
                {contracts.filter((c) => !getDocumentFolder(c.variables_values)).length})
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Barra de búsqueda y filtros */}
      <div className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Buscar por título..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
        >
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>

        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
        >
          <option value="">Todos los clientes</option>
          {clients.map((cli) => (
            <option key={cli.id} value={cli.id}>
              {cli.name}
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between gap-2">
          <select
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          >
            <option value="">Cliente y Empleado</option>
            <option value="client">Para Cliente</option>
            <option value="employee">Para Empleado</option>
          </select>
          <label className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-neutral-300"
            />
            Archivados
          </label>
        </div>

        <div className="flex items-center gap-2 lg:col-span-2">
          <span className="text-[11px] text-neutral-500">Desde:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
          <span className="text-[11px] text-neutral-500">Hasta:</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-neutral-400 bg-neutral-100 p-3 text-sm text-neutral-900 dark:border-neutral-400 dark:bg-neutral-100 dark:text-neutral-900">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {(() => {
        const filteredContracts = contracts.filter((c) => {
          const docFolder = getDocumentFolder(c.variables_values);
          const docAudience = getDocumentAudience(c.variables_values);
          if (folderFilter === "__none__" && docFolder) return false;
          if (folderFilter && folderFilter !== "__none__" && docFolder !== folderFilter) {
            return false;
          }
          if (audienceFilter && docAudience !== audienceFilter) return false;
          return true;
        });

        if (loading) {
          return (
            <div className="flex h-56 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
              <Loader2 className="h-6 w-6 animate-spin text-neutral-900" />
            </div>
          );
        }

        if (filteredContracts.length === 0) {
          return (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white py-16 text-center dark:border-neutral-700 dark:bg-neutral-900">
              <FileText className="mb-3 h-10 w-10 text-neutral-400" />
              <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
                No se encontraron documentos
              </h2>
              <p className="mt-1 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
                Ajusta los filtros o crea un nuevo documento manual, con plantilla o con IA.
              </p>
            </div>
          );
        }

        return (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase text-neutral-500 dark:border-neutral-800 dark:bg-neutral-800/60 dark:text-neutral-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Título</th>
                  <th className="px-4 py-3 font-semibold">Destinatario</th>
                  <th className="px-4 py-3 font-semibold">Carpeta</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 font-semibold">Versión</th>
                  <th className="px-4 py-3 font-semibold">Actualizado</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {filteredContracts.map((c) => {
                  const badge = STATUS_LABELS[c.status] ?? STATUS_LABELS.draft;
                  const expiringSoon = isExpiringSoon(c);
                  const docFolder = getDocumentFolder(c.variables_values);
                  const docAudience = getDocumentAudience(c.variables_values);
                  const empName = c.variables_values?.empleado_nombre;
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40"
                    >
                      <td className="px-4 py-3 font-medium text-neutral-900 dark:text-white">
                        <Link
                          href={`/contracts/${c.id}`}
                          className="flex items-center gap-2 hover:text-neutral-900"
                        >
                          {c.is_locked && (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-neutral-900" />
                          )}
                          <span className="truncate max-w-[260px]">{c.title}</span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600 dark:text-neutral-300">
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex w-fit rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            {docAudience === "employee" ? "Empleado" : "Cliente"}
                          </span>
                          {docAudience === "employee" ? (
                            <span>{empName || "—"}</span>
                          ) : c.client ? (
                            <span>
                              {c.client.name}
                              {c.client.company_name ? ` (${c.client.company_name})` : ""}
                            </span>
                          ) : (
                            <span className="text-neutral-400">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {docFolder ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            <Folder className="h-3 w-3" /> {docFolder}
                          </span>
                        ) : (
                          <span className="text-neutral-400">Sin carpeta</span>
                        )}
                      </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {expiringSoon && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-900">
                            <Clock className="h-3 w-3" /> Por expirar
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500 dark:text-neutral-400">
                      v{c.current_version} · {c.page_size}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500 dark:text-neutral-400">
                      {new Date(c.updated_at).toLocaleDateString("es-ES", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/contracts/${c.id}`}
                          title="Abrir"
                          className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(c.id)}
                          title="Duplicar"
                          className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <a
                          href={`/api/contracts/${c.id}/export/pdf`}
                          title="Descargar PDF"
                          className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(c)}
                          title={c.is_archived ? "Restaurar" : "Archivar"}
                          className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          {c.is_archived ? (
                            <ArchiveRestore className="h-4 w-4" />
                          ) : (
                            <Archive className="h-4 w-4" />
                          )}
                        </button>
                        {!c.is_locked && (
                          <button
                            type="button"
                            onClick={() => handleDelete(c.id)}
                            title="Eliminar borrador"
                            className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-100"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        );
      })()}
    </div>
  );
}
