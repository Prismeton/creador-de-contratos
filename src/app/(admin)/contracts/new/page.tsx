"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus, Loader2, AlertCircle, Sparkles, AlertTriangle } from "lucide-react";
import type { Client, ContractTheme, PageSize, Template } from "@/types/database";
import { SUPPORTED_COUNTRIES, SUPPORTED_LANGUAGES } from "@/lib/templates/jurisdiction";

export default function NewContractPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"manual" | "ai">("manual");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; provider: string } | null>(
    null
  );

  // Manual / Plantilla state
  const [title, setTitle] = useState("Contrato de Prestación de Servicios");
  const [templateId, setTemplateId] = useState<string>("");
  const [clientId, setClientId] = useState<string>("");
  const [country, setCountry] = useState("MX");
  const [language, setLanguage] = useState("es");
  const [pageSize, setPageSize] = useState<PageSize>("A4");
  const [theme, setTheme] = useState<ContractTheme>("corporate");

  // AI guided form state
  const [aiForm, setAiForm] = useState({
    contractType: "Contrato de Prestación de Servicios",
    parties: "",
    object: "",
    amount: "",
    paymentTerms: "",
    deadlines: "",
    notes: "",
  });

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/templates").then((r) => r.json()).catch(() => ({ templates: [] })),
      fetch("/api/clients").then((r) => r.json()).catch(() => ({ clients: [] })),
      fetch("/api/ai/status").then((r) => r.json()).catch(() => null),
    ]).then(([tplData, cliData, statusData]) => {
      setTemplates(tplData.templates ?? []);
      setClients(cliData.clients ?? []);
      if (statusData) setAiStatus(statusData);
    });
  }, []);

  const handleTemplateChange = (id: string) => {
    setTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) {
      setTitle(tpl.name);
      setCountry(tpl.country);
      setLanguage(tpl.language);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          page_size: pageSize,
          theme,
          country,
          language,
          template_id: templateId || null,
          client_id: clientId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo crear el contrato.");
        return;
      }
      router.push(`/contracts/${data.contract.id}`);
    } catch {
      setError("Error de red al crear el contrato.");
    } finally {
      setCreating(false);
    }
  };

  const handleCreateAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...aiForm,
          country,
          language,
          pageSize,
          theme,
          clientId: clientId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo generar el contrato con IA.");
        return;
      }
      router.push(`/contracts/${data.contract.id}`);
    } catch {
      setError("Error de red al comunicarse con el servidor de IA.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-900 dark:text-white">
          <FilePlus className="h-6 w-6 text-neutral-900" />
          Nuevo Documento
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Elige crear desde una plantilla/en blanco o redactar automáticamente con IA.
        </p>
      </div>

      {/* Selector de modo */}
      <div className="flex rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900">
        <button
          type="button"
          onClick={() => {
            setTab("manual");
            setError(null);
          }}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
            tab === "manual"
              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          }`}
        >
          <FilePlus className="h-4 w-4" /> Manual / Plantilla
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("ai");
            setError(null);
          }}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
            tab === "ai"
              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          }`}
        >
          <Sparkles className="h-4 w-4" /> Modo Automático (IA)
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-neutral-400 bg-neutral-100 p-3 text-sm text-neutral-900 dark:border-neutral-400 dark:bg-neutral-100 dark:text-neutral-900">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === "manual" ? (
        <form
          onSubmit={handleCreateManual}
          className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900"
        >
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Plantilla base
            </label>
            <select
              value={templateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            >
              <option value="">Documento en blanco (estándar)</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Cliente (opcional, autocompleta variables)
            </label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            >
              <option value="">Sin cliente seleccionado</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.company_name ? `— ${c.company_name}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Título del documento
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">País / Jurisdicción</label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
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
              <label className="mb-1.5 block text-sm font-medium">Idioma</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Tamaño de hoja</label>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as PageSize)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              >
                <option value="A4">A4 (Internacional)</option>
                <option value="LETTER">Carta / Letter (US/MX)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Diseño del documento</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as ContractTheme)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              >
                <option value="corporate">Corporativo</option>
                <option value="modern">Moderno</option>
                <option value="prismeton">Marca Prismeton</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear y abrir editor
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleCreateAI}
          className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900"
        >
          {aiStatus && !aiStatus.configured && (
            <div className="flex items-start gap-2.5 rounded-lg border border-neutral-300 bg-neutral-100 p-3.5 text-xs text-neutral-900 dark:border-neutral-300 dark:bg-neutral-100 dark:text-neutral-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">
                  API key de IA no configurada (Proveedor activo: {aiStatus.provider})
                </p>
                <p className="mt-0.5">
                  Configura <code>AI_PROVIDER</code> y su clave correspondiente en el servidor (<code>.env.local</code> / Vercel) para usar el modo automático. Mientras tanto, puedes usar el modo Manual y las Plantillas sin restricciones.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium">Tipo de contrato *</label>
            <input
              type="text"
              required
              value={aiForm.contractType}
              onChange={(e) => setAiForm({ ...aiForm, contractType: e.target.value })}
              placeholder="Ej. Contrato de producción y edición de video"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Partes involucradas *</label>
            <textarea
              rows={2}
              required
              value={aiForm.parties}
              onChange={(e) => setAiForm({ ...aiForm, parties: e.target.value })}
              placeholder="Ej. Prismeton (prestador) y Acme Studio S.A. (cliente, rep. Laura Méndez)"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Objeto y alcance del contrato *</label>
            <textarea
              rows={3}
              required
              value={aiForm.object}
              onChange={(e) => setAiForm({ ...aiForm, object: e.target.value })}
              placeholder="Describe detalladamente los servicios, entregables o acuerdo..."
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Monto</label>
              <input
                type="text"
                value={aiForm.amount}
                onChange={(e) => setAiForm({ ...aiForm, amount: e.target.value })}
                placeholder="$2,500 USD"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Forma de pago</label>
              <input
                type="text"
                value={aiForm.paymentTerms}
                onChange={(e) => setAiForm({ ...aiForm, paymentTerms: e.target.value })}
                placeholder="50% anticipo, 50% entrega"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Plazos</label>
              <input
                type="text"
                value={aiForm.deadlines}
                onChange={(e) => setAiForm({ ...aiForm, deadlines: e.target.value })}
                placeholder="30 días hábiles"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">País / Jurisdicción</label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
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
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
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

          <div>
            <label className="mb-1 block text-xs font-medium">Notas libres o condiciones especiales</label>
            <textarea
              rows={2}
              value={aiForm.notes}
              onChange={(e) => setAiForm({ ...aiForm, notes: e.target.value })}
              placeholder="Ej. Incluir cláusula de no competencia por 6 meses..."
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={creating || (aiStatus !== null && !aiStatus.configured)}
              className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {creating ? "Redactando con IA..." : "Generar contrato con IA"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
