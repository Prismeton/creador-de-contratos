"use client";

import React, { useEffect, useState } from "react";
import {
  Send,
  PenTool,
  Clock,
  CheckCircle2,
  Copy,
  X,
  Loader2,
  AlertTriangle,
  Ban,
  Mail,
  Plus,
} from "lucide-react";
import type { Contract } from "@/types/database";
import {
  SignatureCapture,
  type SignatureCaptureValue,
} from "@/components/signature/SignatureCapture";
import { getSignatureMode } from "@/lib/documents/folders";

interface StatusEvent {
  id: string;
  to_status: string;
  actor_type: string;
  note: string | null;
  created_at: string;
}

interface SigningFlowPanelProps {
  contract: Contract;
  hasDefaultSignature: boolean;
  defaultAdminName: string;
  missingVariables: string[];
  onContractUpdated: (c: Contract) => void;
}

export function SigningFlowPanel({
  contract,
  hasDefaultSignature,
  defaultAdminName,
  missingVariables,
  onContractUpdated,
}: SigningFlowPanelProps) {
  const [events, setEvents] = useState<StatusEvent[]>([]);
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [adminSignOpen, setAdminSignOpen] = useState(false);

  const [recipientEmail, setRecipientEmail] = useState(
    contract.variables_values?.cliente_email || ""
  );
  const [expirationDays, setExpirationDays] = useState(14);
  const [sending, setSending] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);

  const [adminName, setAdminName] = useState(defaultAdminName || "Prismeton");
  const [useDefaultSig, setUseDefaultSig] = useState(hasDefaultSignature);
  const [sigValue, setSigValue] = useState<SignatureCaptureValue>({
    signatureType: "drawn",
    dataUrl: null,
  });
  const [signingAdmin, setSigningAdmin] = useState(false);

  const [sendPdfModalOpen, setSendPdfModalOpen] = useState(false);
  const [pdfRecipients, setPdfRecipients] = useState<string[]>([]);
  const [newPdfEmail, setNewPdfEmail] = useState("");
  const [pdfMessage, setPdfMessage] = useState("");
  const [sendingPdf, setSendingPdf] = useState(false);
  const [pdfSendNotice, setPdfSendNotice] = useState<string | null>(null);

  const openSendPdfModal = (extraEmail?: string | null) => {
    const initial: string[] = [];
    const candidate = extraEmail?.trim() || contract.variables_values?.cliente_email?.trim();
    if (candidate) initial.push(candidate);
    setPdfRecipients(Array.from(new Set(initial)));
    setNewPdfEmail("");
    setPdfMessage("");
    setPdfSendNotice(null);
    setSendPdfModalOpen(true);
  };

  const addPdfRecipient = () => {
    const clean = newPdfEmail.trim();
    if (!clean) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setPdfSendNotice("Ingresa un correo electrónico válido.");
      return;
    }
    if (!pdfRecipients.includes(clean)) {
      setPdfRecipients((prev) => [...prev, clean]);
    }
    setNewPdfEmail("");
    setPdfSendNotice(null);
  };

  const handleSendPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    const pending = newPdfEmail.trim();
    const list =
      pending && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pending) && !pdfRecipients.includes(pending)
        ? [...pdfRecipients, pending]
        : pdfRecipients;

    if (list.length === 0) {
      setPdfSendNotice("Agrega al menos un correo destinatario.");
      return;
    }

    setSendingPdf(true);
    setPdfSendNotice(null);
    try {
      const res = await fetch(`/api/contracts/${contract.id}/send-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: list,
          message: pdfMessage.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPdfSendNotice(data.error ?? "No se pudo enviar el PDF.");
      } else if (data.emailResult && !data.emailResult.sent) {
        const reason = data.emailResult.reason as string | undefined;
        setPdfSendNotice(
          reason === "EMAIL_NOT_CONFIGURED"
            ? "Correo no enviado (RESEND_API_KEY no configurada)."
            : `No se pudo enviar el correo (${reason ?? "Error de Resend"}).`
        );
      } else {
        setPdfRecipients(list);
        setNewPdfEmail("");
        setPdfSendNotice(`PDF enviado correctamente a: ${list.join(", ")}`);
        loadEvents();
      }
    } finally {
      setSendingPdf(false);
    }
  };

  const loadEvents = async () => {
    const res = await fetch(`/api/contracts/${contract.id}/events`);
    if (res.ok) {
      const data = await res.json();
      setEvents(data.events ?? []);
    }
  };

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contract.id, contract.status]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setEmailNotice(null);
    try {
      const res = await fetch(`/api/contracts/${contract.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientEmail, expirationDays }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error ?? "No se pudo enviar el contrato");
      } else {
        setGeneratedUrl(data.signingUrl);
        if (data.emailResult && !data.emailResult.sent) {
          const reason = data.emailResult.reason as string | undefined;
          setEmailNotice(
            reason === "EMAIL_NOT_CONFIGURED"
              ? "Correo no enviado (RESEND_API_KEY no configurada). Copia y envía el enlace manualmente."
              : `No se pudo enviar el correo (${reason ?? "Error de Resend"}). Copia y envía el enlace manualmente.`
          );
        } else {
          setEmailNotice("Enlace enviado por correo al cliente.");
        }
        if (data.contract) onContractUpdated(data.contract);
      }
    } finally {
      setSending(false);
    }
  };

  const handleAdminSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!useDefaultSig && !sigValue.dataUrl) {
      alert("Por favor plasma tu firma o selecciona tu firma predeterminada.");
      return;
    }
    setSigningAdmin(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const res = await fetch(`/api/contracts/${contract.id}/admin-sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signerName: adminName,
          useDefaultSignature: useDefaultSig,
          signatureType: sigValue.signatureType,
          signatureDataUrl: sigValue.dataUrl ?? undefined,
          typedFont: sigValue.typedFont,
          signerTimezone: tz,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error ?? "Error al firmar");
      } else {
        setAdminSignOpen(false);
        if (data.contract) onContractUpdated(data.contract);
      }
    } finally {
      setSigningAdmin(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm("¿Cancelar este contrato y revocar los enlaces activos?")) return;
    const res = await fetch(`/api/contracts/${contract.id}/cancel`, {
      method: "POST",
    });
    const data = await res.json();
    if (res.ok && data.contract) {
      onContractUpdated(data.contract);
    }
  };

  const isSolo = getSignatureMode(contract.variables_values) === "solo";

  return (
    <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white">
        <PenTool className="h-4 w-4 text-neutral-900" />
        {isSolo ? "Firma Directa (Solo yo)" : "Firma Remota y Estados"}
      </h2>

      <div className="space-y-2">
        {isSolo && !["signed", "cancelled"].includes(contract.status) && (
          <button
            type="button"
            onClick={() => setAdminSignOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            <PenTool className="h-3.5 w-3.5" />
            Firmar ahora (Solo mi firma)
          </button>
        )}

        {!isSolo && contract.status === "client_signed" && (
          <button
            type="button"
            onClick={() => setAdminSignOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-bold text-white hover:bg-neutral-800"
          >
            <PenTool className="h-3.5 w-3.5" />
            Firmar como Administrador (Pendiente)
          </button>
        )}

        {!isSolo && !["signed", "cancelled", "client_signed"].includes(contract.status) && (
          <button
            type="button"
            onClick={() => {
              setRecipientEmail(contract.variables_values?.cliente_email || recipientEmail);
              setGeneratedUrl(null);
              setSendModalOpen(true);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            <Send className="h-3.5 w-3.5" />
            {contract.status === "draft" ? "Enviar para firma" : "Reenviar nuevo enlace"}
          </button>
        )}

        {contract.status === "signed" && (
          <>
            <div className="flex items-center gap-2 rounded-lg bg-neutral-100 p-2.5 text-xs font-medium text-neutral-900 dark:bg-neutral-100 dark:text-neutral-900">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{isSolo ? "Firmado (solo tu firma)" : "Firmado por ambas partes"}</span>
            </div>
            <button
              type="button"
              onClick={() => openSendPdfModal()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              <Mail className="h-3.5 w-3.5" />
              Enviar PDF por correo
            </button>
          </>
        )}

        {!["signed", "cancelled", "draft"].includes(contract.status) && (
          <button
            type="button"
            onClick={handleCancel}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-400 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-neutral-100 dark:border-neutral-400 dark:hover:bg-neutral-100"
          >
            <Ban className="h-3.5 w-3.5" /> Cancelar contrato
          </button>
        )}
      </div>

      {/* Historial de eventos */}
      <div className="border-t border-neutral-100 pt-3 dark:border-neutral-800">
        <p className="mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase text-neutral-500">
          <Clock className="h-3 w-3" /> Historial de estados
        </p>
        <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="border-l-2 border-neutral-400 pl-2.5 text-[11px]"
            >
              <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                {ev.to_status} ·{" "}
                <span className="font-normal text-neutral-400">
                  {new Date(ev.created_at).toLocaleString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </p>
              {ev.note && (
                <p className="text-neutral-500 dark:text-neutral-400">{ev.note}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Modal Enviar enlace */}
      {sendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-neutral-800 dark:bg-neutral-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold">Enviar documento para firma</h3>
              <button
                type="button"
                onClick={() => setSendModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {missingVariables.length > 0 && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-neutral-300 bg-neutral-100 p-3 text-xs text-neutral-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Aún tienes variables sin rellenar:{" "}
                  <strong>{missingVariables.map((v) => `{{${v}}}`).join(", ")}</strong>
                </span>
              </div>
            )}

            {generatedUrl ? (
              <div className="space-y-3">
                {emailNotice && (
                  <p className="text-xs text-neutral-600 dark:text-neutral-300">
                    {emailNotice}
                  </p>
                )}
                <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-700 dark:bg-neutral-800">
                  <input
                    type="text"
                    readOnly
                    value={generatedUrl}
                    className="flex-1 bg-transparent font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(generatedUrl)}
                    className="inline-flex items-center gap-1 rounded bg-neutral-900 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    <Copy className="h-3 w-3" /> Copiar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSend} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Correo del cliente *
                  </label>
                  <input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="cliente@empresa.com"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Expiración del enlace (días)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={expirationDays}
                    onChange={(e) => setExpirationDays(Number(e.target.value) || 14)}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSendModalOpen(false)}
                    className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium dark:border-neutral-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
                  >
                    {sending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Generar enlace y enviar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Firma Administrador */}
      {adminSignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAdminSign}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Completar Firma (Administrador)</h3>
              <button
                type="button"
                onClick={() => setAdminSignOpen(false)}
                className="text-neutral-400 hover:text-neutral-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">
                Nombre del representante *
              </label>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>

            {hasDefaultSignature && (
              <label className="flex items-center gap-2 rounded-lg border border-neutral-200 p-3 text-xs dark:border-neutral-700">
                <input
                  type="checkbox"
                  checked={useDefaultSig}
                  onChange={(e) => setUseDefaultSig(e.target.checked)}
                />
                Usar mi firma predeterminada guardada en Perfil y Ajustes
              </label>
            )}

            {!useDefaultSig && (
              <SignatureCapture
                defaultName={adminName}
                onChange={(val) => setSigValue(val)}
              />
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdminSignOpen(false)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium dark:border-neutral-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={signingAdmin}
                className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                {signingAdmin && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Firmar y Finalizar Documento
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Enviar PDF firmado por correo */}
      {sendPdfModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSendPdf}
            className="w-full max-w-md space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                Enviar PDF firmado por correo
              </h3>
              <button
                type="button"
                onClick={() => setSendPdfModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-neutral-500">
              Envía el PDF final con firmas y certificado a la persona que firmó y a cualquier correo adicional que necesites.
            </p>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Destinatarios
              </label>

              {pdfRecipients.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {pdfRecipients.map((email) => (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-900"
                    >
                      {email}
                      <button
                        type="button"
                        onClick={() =>
                          setPdfRecipients((prev) => prev.filter((e) => e !== email))
                        }
                        className="text-neutral-500 hover:text-neutral-900"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="email"
                  value={newPdfEmail}
                  onChange={(e) => setNewPdfEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addPdfRecipient();
                    }
                  }}
                  placeholder="Agregar correo (ej. socio@empresa.com)"
                  className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                />
                <button
                  type="button"
                  onClick={addPdfRecipient}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-900 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Mensaje opcional
              </label>
              <textarea
                rows={3}
                value={pdfMessage}
                onChange={(e) => setPdfMessage(e.target.value)}
                placeholder="Adjunto enviamos el documento firmado en formato PDF..."
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>

            {pdfSendNotice && (
              <div className="rounded-lg border border-neutral-300 bg-neutral-100 p-2.5 text-xs text-neutral-900">
                {pdfSendNotice}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSendPdfModalOpen(false)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium dark:border-neutral-700"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={sendingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                {sendingPdf && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Enviar PDF
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
