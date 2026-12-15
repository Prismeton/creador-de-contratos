"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  BrandSettings,
  ContractStatus,
  ContractTheme,
  OptionalSections,
  PageSize,
  TipTapDocument,
} from "@/types/database";
import { ContractPreview } from "@/components/editor/ContractPreview";
import {
  SignatureCapture,
  type SignatureCaptureValue,
} from "@/components/signature/SignatureCapture";

const CONSENT_TEXT =
  "Acepto firmar este documento electrónicamente y reconozco que mi firma electrónica tiene la misma validez y efecto legal que una firma autógrafa.";

interface PublicContractPayload {
  contract: {
    id: string;
    title: string;
    status: ContractStatus;
    theme: ContractTheme;
    page_size: PageSize;
    include_legal_notice: boolean;
    optional_sections?: OptionalSections;
    content_json: TipTapDocument;
    variables_values: Record<string, string>;
  };
  companyName: string;
  brandSettings: BrandSettings | null;
  logoUrl: string | null;
  recipientEmail: string;
  expiresAt: string;
}

export default function PublicSignPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [data, setData] = useState<PublicContractPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [signerName, setSignerName] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [sigValue, setSigValue] = useState<SignatureCaptureValue>({
    signatureType: "drawn",
    dataUrl: null,
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedHash, setCompletedHash] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false);

  useEffect(() => {
    fetch(`/api/sign/${token}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setLoadError(json.error ?? "Enlace no disponible.");
        } else {
          setData(json);
        }
      })
      .catch(() => setLoadError("No se pudo cargar el contrato."))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!signerName.trim()) {
      setSubmitError("Por favor escribe tu nombre completo.");
      return;
    }
    if (!consentAccepted) {
      setSubmitError("Debes aceptar la casilla de consentimiento.");
      return;
    }
    if (!sigValue.dataUrl) {
      setSubmitError("Por favor dibuja, escribe o sube tu firma.");
      return;
    }

    setSubmitting(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const res = await fetch(`/api/sign/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signerName: signerName.trim(),
          consentAccepted: true,
          consentText: CONSENT_TEXT,
          signatureType: sigValue.signatureType,
          signatureDataUrl: sigValue.dataUrl,
          typedFont: sigValue.typedFont,
          signerTimezone: tz,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error ?? "No se pudo registrar tu firma.");
      } else {
        setCompletedHash(json.documentHash);
      }
    } catch {
      setSubmitError("Error de conexión al enviar la firma.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    const reason = prompt("¿Deseas indicar el motivo del rechazo? (opcional)") ?? "";
    setSubmitting(true);
    try {
      const res = await fetch(`/api/sign/${token}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (res.ok) setRejected(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-100">
        <Loader2 className="h-8 w-8 animate-spin text-neutral-900" />
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-4">
        <div className="max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-neutral-900" />
          <h1 className="text-lg font-bold text-neutral-900">Enlace no disponible</h1>
          <p className="mt-2 text-sm text-neutral-600">{loadError}</p>
        </div>
      </div>
    );
  }

  if (completedHash || ["client_signed", "signed"].includes(data.contract.status)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-4">
        <div className="max-w-lg rounded-2xl border border-neutral-300 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-neutral-900" />
          <h1 className="text-xl font-bold text-neutral-900">
            ¡Firma registrada correctamente!
          </h1>
          <p className="mt-2 text-sm text-neutral-600">
            Gracias por firmar <strong>{data.contract.title}</strong>.{" "}
            {data.companyName} ha sido notificado para completar su contrafirma. Recibirás una copia del PDF final firmado por correo.
          </p>
          {completedHash && (
            <p className="mt-4 break-all rounded-lg bg-neutral-50 p-3 font-mono text-[11px] text-neutral-500">
              SHA-256: {completedHash}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (rejected || data.contract.status === "rejected" || data.contract.status === "cancelled") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-4">
        <div className="max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
          <XCircle className="mx-auto mb-3 h-10 w-10 text-neutral-500" />
          <h1 className="text-lg font-bold text-neutral-900">
            Documento {rejected || data.contract.status === "rejected" ? "rechazado" : "cancelado"}
          </h1>
          <p className="mt-2 text-sm text-neutral-600">
            Este contrato ya no se encuentra abierto para firma.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-100 pb-16">
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-neutral-900" />
            <div>
              <p className="text-sm font-bold text-neutral-900">{data.companyName}</p>
              <p className="text-[11px] text-neutral-500">
                Para: {data.recipientEmail}
              </p>
            </div>
          </div>
          <a
            href="#firmar"
            className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
          >
            Ir a firmar
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-3 pt-6 sm:px-6">
        <ContractPreview
          title={data.contract.title}
          content={data.contract.content_json}
          variables={data.contract.variables_values ?? {}}
          pageSize={data.contract.page_size}
          theme={data.contract.theme}
          includeLegalNotice={data.contract.include_legal_notice}
          includeCoverPage={Boolean(data.contract.optional_sections?.cover_page)}
          includeSignatures={data.contract.optional_sections?.signatures !== false}
          logoUrl={data.logoUrl}
          brandSettings={data.brandSettings ?? undefined}
        />

        <section
          id="firmar"
          className="mx-auto max-w-2xl rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 className="text-lg font-bold text-neutral-900">
            Firmar Electrónicamente
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Revisa el documento arriba, escribe tu nombre completo y plasma tu firma.
          </p>

          {submitError && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-neutral-400 bg-neutral-100 p-3 text-xs text-neutral-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSign} className="mt-5 space-y-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                Nombre completo del firmante *
              </label>
              <input
                type="text"
                required
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Ej. Laura Méndez García"
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                Tu firma *
              </label>
              <SignatureCapture
                defaultName={signerName}
                onChange={(val) => setSigValue(val)}
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs text-neutral-700">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 rounded border-neutral-300"
              />
              <span>{CONSENT_TEXT}</span>
            </label>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <button
                type="button"
                disabled={submitting}
                onClick={handleReject}
                className="rounded-lg border border-neutral-400 px-4 py-2.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 disabled:opacity-50"
              >
                Rechazar contrato
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Firmar y Enviar
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
