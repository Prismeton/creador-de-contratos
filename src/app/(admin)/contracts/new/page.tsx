"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus, Loader2, AlertCircle, Sparkles, AlertTriangle, Users, Briefcase, Folder } from "lucide-react";
import type { Client, ContractTheme, DocumentFolder, PageSize, Template } from "@/types/database";
import { SUPPORTED_COUNTRIES, SUPPORTED_LANGUAGES } from "@/lib/templates/jurisdiction";
import type { DocumentAudience, SignatureMode } from "@/lib/documents/folders";

export default function NewContractPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"manual" | "ai">("manual");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; provider: string } | null>(
    null
  );

  // Manual / Plantilla state
  const [folders, setFolders] = useState<DocumentFolder[]>([]);
  const [folderId, setFolderId] = useState<string>("");
  const [customFolder, setCustomFolder] = useState<string>("");
  const [audience, setAudience] = useState<DocumentAudience>("client");
  const [signatureMode, setSignatureMode] = useState<SignatureMode>("multi");
  const [employeeName, setEmployeeName] = useState("");
  const [employeeRole, setEmployeeRole] = useState("");
  const [employeeId, setEmployeeId] = useState("");

  const [title, setTitle] = useState("Documento sin título");
  const [templateId, setTemplateId] = useState<string>("");
  const [clientId, setClientId] = useState<string>("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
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
      fetch("/api/folders").then((r) => r.json()).catch(() => ({ folders: [] })),
    ]).then(([tplData, cliData, statusData, foldersData]) => {
      setTemplates(tplData.templates ?? []);
      setClients(cliData.clients ?? []);
      if (statusData) setAiStatus(statusData);
      setFolders(foldersData.folders ?? []);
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
      let resolvedFolderId: string | null = folderId && folderId !== "__custom__" ? folderId : null;
      if (folderId === "__custom__" && customFolder.trim()) {
        const folderRes = await fetch("/api/folders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: customFolder.trim() }),
        });
        const folderData = await folderRes.json().catch(() => ({}));
        if (folderRes.ok && folderData.folder?.id) {
          resolvedFolderId = folderData.folder.id;
        }
      }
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
          client_id: audience === "client" ? clientId || null : null,
          folder_id: resolvedFolderId,
          audience,
          signature_mode: signatureMode,
          employee_name: audience === "employee" ? employeeName : undefined,
          employee_role: audience === "employee" ? employeeRole : undefined,
          employee_id: audience === "employee" ? employeeId : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo crear el documento.");
        return;
      }
      router.push(`/contracts/${data.contract.id}`);
    } catch {
      setError("Error de red al crear el documento.");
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
          {/* 1. ¿Para quién es el documento? */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              ¿Para quién es este documento?
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAudience("client")}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  audience === "client"
                    ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                    : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                }`}
              >
                <Users className="h-4 w-4" />
                Para un Cliente
              </button>
              <button
                type="button"
                onClick={() => setAudience("employee")}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  audience === "employee"
                    ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                    : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                }`}
              >
                <Briefcase className="h-4 w-4" />
                Para un Colaborador / Empleado
              </button>
            </div>
          </div>

          {/* 2. ¿Quién firma este documento? */}
          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              ¿Quién firma este documento?
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSignatureMode("multi")}
                className={`flex flex-col items-start rounded-lg border px-4 py-2.5 text-left transition-colors ${
                  signatureMode === "multi"
                    ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                    : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                }`}
              >
                <span className="text-sm font-medium">2 o más firmas (yo y otros)</span>
                <span className="text-[11px] opacity-80">
                  Envía enlace de firma y PDF final al destinatario
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSignatureMode("solo")}
                className={`flex flex-col items-start rounded-lg border px-4 py-2.5 text-left transition-colors ${
                  signatureMode === "solo"
                    ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                    : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                }`}
              >
                <span className="text-sm font-medium">Solo mi firma (solo yo)</span>
                <span className="text-[11px] opacity-80">
                  Firma directa sin enviar correos a terceros
                </span>
              </button>
            </div>
          </div>

          {/* 3. ¿Qué tipo de documento / carpeta es? */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300">
              <Folder className="h-4 w-4" /> Tipo / Carpeta del documento
            </label>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            >
              <option value="">Sin carpeta (Provisional)</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
              <option value="__custom__">+ Nueva carpeta...</option>
            </select>
            {folderId === "__custom__" && (
              <input
                type="text"
                value={customFolder}
                onChange={(e) => setCustomFolder(e.target.value)}
                placeholder="Escribe el nombre de la carpeta (ej. Finiquitos)"
                className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            )}
          </div>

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

          {audience === "client" ? (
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
                {clients
                  .filter((c) => c.custom_variables?._contact_type !== "employee")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.company_name ? `— ${c.company_name}` : ""}
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3.5 dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Colaborador / Empleado (elige del directorio o escribe datos provisionales)
              </p>
              <select
                value={selectedEmployeeId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedEmployeeId(id);
                  const emp = clients.find((c) => c.id === id);
                  if (emp) {
                    setEmployeeName(emp.name);
                    setEmployeeRole(emp.company_name);
                    setEmployeeId(emp.tax_id);
                  }
                }}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-900"
              >
                <option value="">Seleccionar colaborador guardado (o escribir abajo)...</option>
                {clients
                  .filter((c) => c.custom_variables?._contact_type === "employee")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.company_name ? `— ${c.company_name}` : ""}
                    </option>
                  ))}
              </select>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="Nombre completo"
                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                />
                <input
                  type="text"
                  value={employeeRole}
                  onChange={(e) => setEmployeeRole(e.target.value)}
                  placeholder="Cargo / Puesto"
                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                />
                <input
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="Documento / ID"
                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                />
              </div>
            </div>
          )}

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
