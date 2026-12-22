"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  Loader2,
  PlusCircle,
  Receipt,
  Search,
  Trash2,
} from "lucide-react";
import type { Invoice } from "@/types/database";
import { formatMoney, INVOICE_STATUS_LABELS } from "@/lib/invoices/calc";
import { PasswordConfirmModal } from "@/components/layout/PasswordConfirmModal";

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/invoices?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "No se pudieron cargar las facturas.");
      } else {
        setInvoices(data.invoices ?? []);
      }
    } catch {
      setError("Error de conexión al cargar facturas.");
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadInvoices();
    }, 250);
    return () => clearTimeout(t);
  }, [loadInvoices]);

  const handleConfirmDelete = async (password: string): Promise<string | null> => {
    if (!deleteTarget) return null;
    const res = await fetch(`/api/invoices/${deleteTarget.id}`, {
      method: "DELETE",
      headers: { "x-confirm-password": encodeURIComponent(password) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return data.error ?? "No se pudo eliminar la factura.";
    }
    setInvoices((prev) => prev.filter((i) => i.id !== deleteTarget.id));
    setDeleteTarget(null);
    return null;
  };

  const paidTotal = invoices
    .filter((i) => i.status === "paid")
    .reduce((acc, i) => acc + Number(i.total || 0), 0);
  const pendingTotal = invoices
    .filter((i) => i.status === "sent" || i.status === "overdue")
    .reduce((acc, i) => acc + Number(i.total || 0), 0);
  const summaryCurrency = invoices[0]?.currency || "USD";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
            Facturas
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Crea, administra, descarga en PDF y envía facturas a tus clientes.
          </p>
        </div>
        <Link
          href="/invoices/new"
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          <PlusCircle className="h-4 w-4" />
          Nueva factura
        </Link>
      </div>

      {/* Resumen rápido */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total facturas</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900 dark:text-white">
            {invoices.length}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Cobrado</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatMoney(paidTotal, summaryCurrency)}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Por cobrar</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400">
            {formatMoney(pendingTotal, summaryCurrency)}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Buscar por número o cliente..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
        >
          <option value="">Todos los estados</option>
          {Object.entries(INVOICE_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-52 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-900 dark:text-white" />
        </div>
      ) : invoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white py-16 text-center dark:border-neutral-700 dark:bg-neutral-900">
          <Receipt className="mb-3 h-10 w-10 text-neutral-400" />
          <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
            Aún no hay facturas
          </h2>
          <p className="mt-1 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
            Crea tu primera factura para descargarla en PDF o enviarla por correo.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase text-neutral-500 dark:border-neutral-800 dark:bg-neutral-800/60 dark:text-neutral-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Número</th>
                <th className="px-4 py-3 font-semibold">Cliente</th>
                <th className="px-4 py-3 font-semibold">Fecha</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {invoices.map((inv) => {
                const badge =
                  INVOICE_STATUS_LABELS[inv.status] ?? INVOICE_STATUS_LABELS.draft;
                return (
                  <tr
                    key={inv.id}
                    className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40"
                  >
                    <td className="px-4 py-3 font-semibold text-neutral-900 dark:text-white">
                      <Link href={`/invoices/${inv.id}`} className="hover:underline">
                        {inv.invoice_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-600 dark:text-neutral-300">
                      <p className="font-medium text-neutral-900 dark:text-white">
                        {inv.client_company || inv.client_name || "—"}
                      </p>
                      {inv.client_company && inv.client_name && (
                        <p className="text-[11px] text-neutral-500">{inv.client_name}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500">
                      {inv.issue_date}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold text-neutral-900 dark:text-white">
                      {formatMoney(inv.total, inv.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/invoices/${inv.id}`}
                          title="Abrir"
                          className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        <a
                          href={`/api/invoices/${inv.id}/export/pdf`}
                          title="Descargar PDF"
                          className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(inv)}
                          title="Eliminar factura"
                          className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-white"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PasswordConfirmModal
        open={deleteTarget !== null}
        title="Eliminar factura"
        description={
          deleteTarget
            ? `¿Eliminar definitivamente la factura "${deleteTarget.invoice_number}"?`
            : ""
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
