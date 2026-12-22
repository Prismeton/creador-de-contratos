"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Loader2,
  Mail,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type {
  Client,
  CompanyProfile,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
} from "@/types/database";
import {
  calculateInvoiceTotals,
  formatMoney,
  INVOICE_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
} from "@/lib/invoices/calc";
import { PasswordConfirmModal } from "@/components/layout/PasswordConfirmModal";

interface InvoiceFormProps {
  mode: "create" | "edit";
  initialInvoice?: Invoice;
  suggestedNumber?: string;
  clients: Client[];
  profile: CompanyProfile | null;
}

export function InvoiceForm({
  mode,
  initialInvoice,
  suggestedNumber,
  clients,
  profile,
}: InvoiceFormProps) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

  const [invoiceNumber, setInvoiceNumber] = useState(
    initialInvoice?.invoice_number ?? suggestedNumber ?? ""
  );
  const [status, setStatus] = useState<InvoiceStatus>(
    initialInvoice?.status ?? "draft"
  );
  const [clientId, setClientId] = useState<string>(initialInvoice?.client_id ?? "");
  const [clientName, setClientName] = useState(initialInvoice?.client_name ?? "");
  const [clientCompany, setClientCompany] = useState(
    initialInvoice?.client_company ?? ""
  );
  const [clientEmail, setClientEmail] = useState(initialInvoice?.client_email ?? "");
  const [clientTaxId, setClientTaxId] = useState(initialInvoice?.client_tax_id ?? "");
  const [clientAddress, setClientAddress] = useState(
    initialInvoice?.client_address ?? ""
  );
  const [currency, setCurrency] = useState(initialInvoice?.currency ?? "USD");
  const [issueDate, setIssueDate] = useState(initialInvoice?.issue_date ?? today);
  const [dueDate, setDueDate] = useState(initialInvoice?.due_date ?? "");
  const [items, setItems] = useState<InvoiceItem[]>(
    initialInvoice?.items && initialInvoice.items.length > 0
      ? initialInvoice.items
      : [{ description: "", quantity: 1, unit_price: 0 }]
  );
  const [taxRate, setTaxRate] = useState<number>(
    Number(initialInvoice?.tax_rate ?? 0)
  );
  const [discountAmount, setDiscountAmount] = useState<number>(
    Number(initialInvoice?.discount_amount ?? 0)
  );
  const [paymentDetails, setPaymentDetails] = useState(
    initialInvoice?.payment_details ?? profile?.payment_details ?? ""
  );
  const [notes, setNotes] = useState(initialInvoice?.notes ?? "");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [sendOpen, setSendOpen] = useState(false);
  const [sendTo, setSendTo] = useState(initialInvoice?.client_email ?? "");
  const [sendMessage, setSendMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendNotice, setSendNotice] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);

  const totals = useMemo(
    () => calculateInvoiceTotals(items, taxRate, discountAmount),
    [items, taxRate, discountAmount]
  );

  const handleSelectClient = (id: string) => {
    setClientId(id);
    const found = clients.find((c) => c.id === id);
    if (found) {
      setClientName(found.name);
      setClientCompany(found.company_name || "");
      setClientEmail(found.email || "");
      setClientTaxId(found.tax_id || "");
      setClientAddress(found.address || "");
      if (!sendTo && found.email) setSendTo(found.email);
    }
  };

  const updateItem = (
    idx: number,
    patch: Partial<InvoiceItem>
  ) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, { description: "", quantity: 1, unit_price: 0 }]);
  };

  const removeItem = (idx: number) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const validItems = items.filter((it) => it.description.trim().length > 0);
    if (validItems.length === 0) {
      setError("Agrega al menos un concepto con descripción.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        invoice_number: invoiceNumber.trim() || undefined,
        status,
        client_id: clientId || null,
        client_name: clientName.trim(),
        client_company: clientCompany.trim(),
        client_email: clientEmail.trim(),
        client_tax_id: clientTaxId.trim(),
        client_address: clientAddress.trim(),
        currency,
        issue_date: issueDate,
        due_date: dueDate || null,
        items: validItems.map((it) => ({
          description: it.description.trim(),
          quantity: Number(it.quantity) || 1,
          unit_price: Number(it.unit_price) || 0,
        })),
        tax_rate: Number(taxRate) || 0,
        discount_amount: Number(discountAmount) || 0,
        notes: notes.trim(),
        payment_details: paymentDetails.trim(),
      };

      const url =
        mode === "create"
          ? "/api/invoices"
          : `/api/invoices/${initialInvoice?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "No se pudo guardar la factura.");
        return;
      }

      if (mode === "create" && data.invoice?.id) {
        router.push(`/invoices/${data.invoice.id}`);
      } else {
        setSuccessMsg("Factura guardada correctamente.");
        if (data.invoice?.invoice_number) {
          setInvoiceNumber(data.invoice.invoice_number);
        }
      }
    } catch {
      setError("Error de conexión al guardar la factura.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!initialInvoice?.id) return;
    setSending(true);
    setSendNotice(null);
    try {
      const res = await fetch(`/api/invoices/${initialInvoice.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: sendTo.trim(),
          message: sendMessage.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSendNotice(data.error ?? "No se pudo enviar la factura.");
      } else if (data.emailResult && !data.emailResult.sent) {
        const reason = data.emailResult.reason as string | undefined;
        setSendNotice(
          reason === "EMAIL_NOT_CONFIGURED"
            ? "Correo no enviado (RESEND_API_KEY no configurada)."
            : `No se pudo enviar el correo (${reason ?? "Error"}).`
        );
      } else {
        setSendNotice(`Factura enviada a ${sendTo.trim()}.`);
        if (data.invoice?.status) setStatus(data.invoice.status);
      }
    } finally {
      setSending(false);
    }
  };

  const handleConfirmDelete = async (password: string): Promise<string | null> => {
    if (!initialInvoice?.id) return null;
    const res = await fetch(`/api/invoices/${initialInvoice.id}`, {
      method: "DELETE",
      headers: { "x-confirm-password": encodeURIComponent(password) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return data.error ?? "No se pudo eliminar la factura.";
    }
    router.push("/invoices");
    return null;
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/invoices"
            className="rounded-lg border border-neutral-200 p-2 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
            title="Volver a facturas"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
              {mode === "create"
                ? "Nueva factura"
                : `Factura ${invoiceNumber || ""}`}
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {mode === "create"
                ? "Completa los datos del cliente y los conceptos facturados."
                : "Edita los datos, descarga el PDF o envíala por correo."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "edit" && initialInvoice && (
            <>
              <a
                href={`/api/invoices/${initialInvoice.id}/export/pdf`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Download className="h-3.5 w-3.5" /> Descargar PDF
              </a>
              <button
                type="button"
                onClick={() => {
                  setSendTo(clientEmail || sendTo);
                  setSendNotice(null);
                  setSendOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Mail className="h-3.5 w-3.5" /> Enviar por correo
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                title="Eliminar factura"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {mode === "create" ? "Crear factura" : "Guardar cambios"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {successMsg}
        </div>
      )}

      {/* Datos generales */}
      <div className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
            Número
          </label>
          <input
            type="text"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            placeholder="FAC-2026-0001"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
            Estado
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          >
            {Object.entries(INVOICE_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
            Moneda
          </label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
            Fecha emisión
          </label>
          <input
            type="date"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
            Vencimiento
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
      </div>

      {/* Datos del cliente */}
      <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Datos del cliente
          </h2>
          <select
            value={clientId}
            onChange={(e) => handleSelectClient(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          >
            <option value="">Seleccionar cliente guardado...</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.company_name ? `(${c.company_name})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-neutral-500">Nombre</label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nombre del cliente"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-500">Empresa</label>
            <input
              type="text"
              value={clientCompany}
              onChange={(e) => setClientCompany(e.target.value)}
              placeholder="Razón social / Empresa"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-500">Correo</label>
            <input
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="cliente@empresa.com"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-500">
              ID Fiscal / RFC / NIT
            </label>
            <input
              type="text"
              value={clientTaxId}
              onChange={(e) => setClientTaxId(e.target.value)}
              placeholder="Identificación fiscal"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-neutral-500">Dirección</label>
            <input
              type="text"
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              placeholder="Dirección fiscal o comercial"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
        </div>
      </div>

      {/* Conceptos */}
      <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Conceptos
          </h2>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            <Plus className="h-3.5 w-3.5" /> Agregar concepto
          </button>
        </div>

        <div className="space-y-2">
          {items.map((item, idx) => {
            const lineTotal =
              (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
            return (
              <div
                key={idx}
                className="grid items-center gap-2 rounded-lg border border-neutral-200 p-2.5 dark:border-neutral-800 sm:grid-cols-12"
              >
                <div className="sm:col-span-6">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      updateItem(idx, { description: e.target.value })
                    }
                    placeholder="Descripción del servicio o producto"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(idx, { quantity: Number(e.target.value) })
                    }
                    placeholder="Cant."
                    className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-right text-xs dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unit_price}
                    onChange={(e) =>
                      updateItem(idx, { unit_price: Number(e.target.value) })
                    }
                    placeholder="Precio"
                    className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-right text-xs dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 sm:col-span-2">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                    {formatMoney(lineTotal, currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    disabled={items.length <= 1}
                    className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 dark:hover:bg-neutral-800"
                    title="Quitar línea"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Totales */}
        <div className="ml-auto max-w-xs space-y-2 border-t border-neutral-200 pt-4 text-xs dark:border-neutral-800">
          <div className="flex items-center justify-between">
            <span className="text-neutral-500">Subtotal</span>
            <span className="font-medium text-neutral-900 dark:text-white">
              {formatMoney(totals.subtotal, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-neutral-500">Descuento</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(Number(e.target.value))}
              className="w-24 rounded-lg border border-neutral-300 px-2 py-1 text-right text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-neutral-500">Impuesto (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={taxRate}
              onChange={(e) => setTaxRate(Number(e.target.value))}
              className="w-24 rounded-lg border border-neutral-300 px-2 py-1 text-right text-xs dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          {totals.taxAmount > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Monto impuestos</span>
              <span className="font-medium text-neutral-900 dark:text-white">
                {formatMoney(totals.taxAmount, currency)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-neutral-900 pt-2 text-base font-bold text-neutral-900 dark:border-white dark:text-white">
            <span>Total</span>
            <span>{formatMoney(totals.total, currency)}</span>
          </div>
        </div>
      </div>

      {/* Datos de pago y notas */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <label className="mb-1.5 block text-xs font-semibold text-neutral-900 dark:text-white">
            Datos de pago
          </label>
          <textarea
            rows={4}
            value={paymentDetails}
            onChange={(e) => setPaymentDetails(e.target.value)}
            placeholder="Banco, número de cuenta, CLABE, PayPal, etc."
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <label className="mb-1.5 block text-xs font-semibold text-neutral-900 dark:text-white">
            Notas / Condiciones
          </label>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Términos de pago, agradecimiento u observaciones..."
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
      </div>

      {/* Modal enviar por correo */}
      {sendOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                  Enviar factura por correo
                </h3>
                <p className="text-xs text-neutral-500">
                  Se enviará el PDF adjunto de la factura {invoiceNumber}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSendOpen(false)}
                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Correo destinatario
                </label>
                <input
                  type="email"
                  value={sendTo}
                  onChange={(e) => setSendTo(e.target.value)}
                  placeholder="cliente@empresa.com"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Mensaje adicional (opcional)
                </label>
                <textarea
                  rows={3}
                  value={sendMessage}
                  onChange={(e) => setSendMessage(e.target.value)}
                  placeholder="Adjuntamos la factura correspondiente..."
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
              {sendNotice && (
                <p className="rounded-lg bg-neutral-100 px-3 py-2 text-xs text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                  {sendNotice}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSendOpen(false)}
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  disabled={sending || !sendTo.trim()}
                  onClick={handleSendEmail}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-900"
                >
                  {sending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Enviar PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <PasswordConfirmModal
        open={deleteOpen}
        title="Eliminar factura"
        description={`¿Eliminar definitivamente la factura "${invoiceNumber}"?`}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </form>
  );
}
