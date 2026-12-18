"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  SignatureCapture,
  type SignatureCaptureValue,
} from "@/components/signature/SignatureCapture";

interface DeletionRequestInfo {
  id: string;
  signer_name: string;
  signer_email: string;
  status: "pending" | "approved" | "rejected";
  reason: string;
  contract?: {
    id: string;
    title: string;
    status: string;
    document_hash: string | null;
  } | null;
}

export default function ApproveDeletionPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<DeletionRequestInfo | null>(null);
  const [companyName, setCompanyName] = useState("Prismeton");
  const [signerName, setSignerName] = useState("");
  const [sigValue, setSigValue] = useState<SignatureCaptureValue>({
    signatureType: "drawn",
    dataUrl: null,
  });
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    status: "approved" | "rejected";
    deleted: boolean;
    pendingCount?: number;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/sign/delete/${token}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setError(d.error ?? "Enlace inválido o expirado.");
        } else {
          setInfo(d.request);
          setCompanyName(d.companyName || "Prismeton");
          setSignerName(d.request?.signer_name || "");
        }
      })
      .catch(() => setError("Error de conexión al cargar la solicitud."))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (action: "approve" | "reject") => {
    if (action === "approve") {
      if (!consent) {
        alert("Debes confirmar que aceptas eliminar este documento.");
        return;
      }
      if (!sigValue.dataUrl) {
        alert("Debes plasmar tu firma electrónica para aprobar la eliminación.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/sign/delete/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          signerName: signerName.trim() || undefined,
          signatureDataUrl: action === "approve" ? sigValue.dataUrl : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error ?? "No se pudo procesar tu respuesta.");
      } else {
        setResult(data);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 dark:bg-neutral-950">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-900 dark:text-white" />
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 p-4 dark:bg-neutral-950">
        <div className="max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-neutral-900 dark:text-white" />
          <h1 className="text-lg font-bold text-neutral-900 dark:text-white">
            Enlace no disponible
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            {error ?? "Esta solicitud no existe o el documento ya fue eliminado."}
          </p>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 p-4 dark:bg-neutral-950">
        <div className="max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          {result.status === "approved" ? (
            <>
              <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-neutral-900 dark:text-white" />
              <h1 className="text-lg font-bold text-neutral-900 dark:text-white">
                Eliminación aprobada
              </h1>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                {result.deleted
                  ? "Todos los firmantes han aprobado. El documento fue eliminado definitivamente."
                  : `Tu firma fue registrada. Queda(n) ${result.pendingCount ?? 0} firma(s) pendiente(s) para eliminar el documento.`}
              </p>
            </>
          ) : (
            <>
              <XCircle className="mx-auto mb-3 h-10 w-10 text-neutral-900 dark:text-white" />
              <h1 className="text-lg font-bold text-neutral-900 dark:text-white">
                Eliminación rechazada
              </h1>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                El documento no será eliminado y se ha registrado tu rechazo.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  if (info.status !== "pending") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 p-4 dark:bg-neutral-950">
        <div className="max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-neutral-900 dark:text-white" />
          <h1 className="text-lg font-bold text-neutral-900 dark:text-white">
            Solicitud ya respondida
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Estado actual: {info.status === "approved" ? "Aprobada" : "Rechazada"}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 px-4 py-10 dark:bg-neutral-950">
      <div className="mx-auto max-w-xl space-y-5 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            {companyName}
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-xl font-bold text-neutral-900 dark:text-white">
            <Trash2 className="h-5 w-5" />
            Aprobar eliminación de documento
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Se ha solicitado eliminar el documento firmado{" "}
            <strong className="text-neutral-900 dark:text-white">
              {info.contract?.title ?? "Documento"}
            </strong>
            . Para proceder, se requiere tu aprobación y firma electrónica.
          </p>
        </div>

        {info.reason && (
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            <strong>Motivo indicado:</strong> {info.reason}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Nombre del firmante
          </label>
          <input
            type="text"
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Tu firma electrónica
          </label>
          <SignatureCapture defaultName={signerName} onChange={setSigValue} />
        </div>

        <label className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 rounded border-neutral-300"
          />
          <span>
            Confirmo que soy <strong>{signerName || info.signer_email}</strong> y
            aprueba la eliminación definitiva de este documento firmado.
          </span>
        </label>

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit("approve")}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Firmar y aprobar eliminación
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit("reject")}
            className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            Rechazar
          </button>
        </div>
      </div>
    </div>
  );
}
