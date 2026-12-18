"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Eye,
  Edit3,
  Download,
  FileText,
  Loader2,
  AlertTriangle,
  Lock,
  Check,
  Braces,
  Info,
  History,
  Wand2,
  Users,
  Globe,
  SlidersHorizontal,
  PenTool,
  Plus,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_OPTIONAL_SECTIONS,
  LEGAL_NOTICE_TEXT,
  type Client,
  type CompanyProfile,
  type Contract,
  type ContractTheme,
  type DocumentFolder,
  type OptionalSections,
  type PageSize,
  type TipTapDocument,
} from "@/types/database";
import {
  buildClientVariables,
  buildCompanyVariables,
  extractVariablesFromTipTap,
  findMissingVariables,
} from "@/lib/variables/engine";
import {
  SUPPORTED_COUNTRIES,
  SUPPORTED_LANGUAGES,
  upsertJurisdictionClause,
} from "@/lib/templates/jurisdiction";
import { ContractEditor } from "@/components/editor/ContractEditor";
import { ContractPreview } from "@/components/editor/ContractPreview";
import { VersionsModal } from "@/components/contracts/VersionsModal";
import { AIAssistPanel } from "@/components/contracts/AIAssistPanel";
import { SigningFlowPanel } from "@/components/contracts/SigningFlowPanel";
import {
  parseSignatureSlots,
  serializeSignatureSlots,
  SIGNATURE_SLOTS_VAR_KEY,
  type SignatureSlot,
} from "@/lib/signatures/slots";
import {
  DOC_AUDIENCE_VAR_KEY,
  DOC_SIGNATURE_MODE_VAR_KEY,
  getDocumentAudience,
  getSignatureMode,
} from "@/lib/documents/folders";

const OPTIONAL_SECTION_LABELS: Array<{ key: keyof OptionalSections; label: string }> = [
  { key: "title", label: "Título" },
  { key: "parties", label: "Partes" },
  { key: "object", label: "Objeto del contrato" },
  { key: "payment", label: "Monto y forma de pago" },
  { key: "deliverables", label: "Plazos y entregables" },
  { key: "confidentiality", label: "Confidencialidad" },
  { key: "intellectual_property", label: "Propiedad intelectual" },
  { key: "termination", label: "Terminación" },
  { key: "jurisdiction", label: "Jurisdicción y ley aplicable" },
  { key: "date", label: "Fecha" },
  { key: "signatures", label: "Bloque de firmas" },
];

export default function ContractWorkspacePage() {
  const params = useParams<{ id: string }>();
  const contractId = params.id;

  const [contract, setContract] = useState<Contract | null>(null);
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [folders, setFolders] = useState<DocumentFolder[]>([]);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [autoClauseNumbers, setAutoClauseNumbers] = useState(true);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/contracts/${contractId}`).then((res) => res.json()),
      fetch("/api/clients").then((res) => res.json()).catch(() => ({ clients: [] })),
      fetch("/api/folders").then((res) => res.json()).catch(() => ({ folders: [] })),
    ])
      .then(([data, cliData, foldersData]) => {
        if (!active) return;
        if (data.error) {
          setError(data.error);
        } else {
          setContract(data.contract);
          setProfile(data.profile ?? null);
          setLogoUrl(data.logoUrl ?? null);
          setClients(cliData.clients ?? []);
          setFolders(foldersData.folders ?? []);
        }
      })
      .catch(() => {
        if (active) setError("No se pudo cargar el contrato.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contractId]);

  const persistDraft = useCallback(async (next: Contract) => {
    if (next.is_locked) return;
    setSaveState("saving");
    try {
      const res = await fetch(`/api/contracts/${next.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: next.title,
          client_id: next.client_id,
          folder_id: next.folder_id ?? null,
          theme: next.theme,
          page_size: next.page_size,
          country: next.country,
          language: next.language,
          include_legal_notice: next.include_legal_notice,
          content_json: next.content_json,
          variables_values: next.variables_values,
          optional_sections: next.optional_sections,
        }),
      });
      setSaveState(res.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
  }, []);

  const scheduleAutoSave = useCallback(
    (updated: Contract) => {
      setContract(updated);
      if (updated.is_locked) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        persistDraft(updated);
      }, 900);
    },
    [persistDraft]
  );

  const usedVariables = useMemo(() => {
    if (!contract) return [];
    return extractVariablesFromTipTap(contract.content_json).filter(
      (k) => !k.startsWith("_")
    );
  }, [contract]);

  const signatureSlots = useMemo(() => {
    if (!contract) return [];
    return parseSignatureSlots(
      contract.variables_values,
      contract.variables_values?.empresa_nombre || profile?.legal_name || "Prismeton"
    );
  }, [contract, profile?.legal_name]);

  const updateSignatureSlots = (nextSlots: SignatureSlot[]) => {
    if (!contract) return;
    scheduleAutoSave({
      ...contract,
      variables_values: {
        ...(contract.variables_values ?? {}),
        [SIGNATURE_SLOTS_VAR_KEY]: serializeSignatureSlots(nextSlots),
      },
    });
  };

  const missingVariables = useMemo(() => {
    if (!contract) return [];
    return findMissingVariables(contract.content_json, contract.variables_values ?? {});
  }, [contract]);

  const applyCompanyVariables = () => {
    if (!contract) return;
    const companyVars = buildCompanyVariables(profile);
    scheduleAutoSave({
      ...contract,
      variables_values: { ...contract.variables_values, ...companyVars },
    });
  };

  const handleSelectClient = (clientId: string) => {
    if (!contract) return;
    const client = clients.find((c) => c.id === clientId) ?? null;
    const clientVars = buildClientVariables(client);
    scheduleAutoSave({
      ...contract,
      client_id: client ? client.id : null,
      variables_values: { ...contract.variables_values, ...clientVars },
    });
  };

  const handleGenerateTitle = () => {
    if (!contract || contract.is_locked) return;
    const clientName =
      contract.variables_values?.cliente_empresa ||
      contract.variables_values?.cliente_nombre ||
      "Cliente";
    const companyName = profile?.legal_name || "Prismeton";
    const dateStr = new Date().toISOString().slice(0, 10);
    scheduleAutoSave({
      ...contract,
      title: `Contrato ${companyName} - ${clientName} (${dateStr})`,
    });
  };

  const handleApplyJurisdiction = () => {
    if (!contract || contract.is_locked) return;
    const updatedDoc = upsertJurisdictionClause(
      contract.content_json,
      contract.country,
      contract.language
    );
    setEditorKey((k) => k + 1);
    scheduleAutoSave({ ...contract, content_json: updatedDoc });
  };

  const handleInsertAIText = (text: string) => {
    if (!contract || contract.is_locked) return;
    const paragraphs = text
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => ({
        type: "paragraph",
        content: [{ type: "text", text: p }],
      }));
    const updatedDoc: TipTapDocument = {
      type: "doc",
      content: [...contract.content_json.content, ...paragraphs],
    };
    setEditorKey((k) => k + 1);
    scheduleAutoSave({ ...contract, content_json: updatedDoc });
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-900" />
      </div>
    );
  }

  if (error || !contract) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-neutral-400 bg-neutral-100 p-6 text-center text-neutral-900 dark:border-neutral-400 dark:bg-neutral-100 dark:text-neutral-900">
        <p className="font-semibold">{error ?? "Contrato no encontrado"}</p>
        <Link href="/" className="mt-4 inline-block text-sm underline">
          Volver al panel
        </Link>
      </div>
    );
  }

  const sections = contract.optional_sections ?? DEFAULT_OPTIONAL_SECTIONS;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Link
            href="/"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            title="Volver"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <input
            type="text"
            disabled={contract.is_locked}
            value={contract.title}
            onChange={(e) => scheduleAutoSave({ ...contract, title: e.target.value })}
            className="min-w-0 flex-1 bg-transparent text-base font-bold text-neutral-900 focus:outline-none dark:text-white"
          />
          {!contract.is_locked && (
            <button
              type="button"
              onClick={handleGenerateTitle}
              title="Generar título automático"
              className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800"
            >
              <Wand2 className="h-4 w-4" />
            </button>
          )}
          {contract.is_locked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-900">
              <Lock className="h-3 w-3" /> Bloqueado
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {saveState === "saving" && "Guardando..."}
            {saveState === "saved" && (
              <span className="inline-flex items-center gap-1 text-neutral-900">
                <Check className="h-3.5 w-3.5" /> Guardado
              </span>
            )}
            {saveState === "error" && <span className="text-neutral-900">Error</span>}
          </span>

          <button
            type="button"
            onClick={() => setVersionsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <History className="h-3.5 w-3.5" /> v{contract.current_version}
          </button>

          <div className="flex rounded-lg border border-neutral-200 p-0.5 dark:border-neutral-700">
            <button
              type="button"
              onClick={() => setMode("edit")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                mode === "edit"
                  ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                  : "text-neutral-600 dark:text-neutral-300"
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" /> Editar
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                mode === "preview"
                  ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                  : "text-neutral-600 dark:text-neutral-300"
              }`}
            >
              <Eye className="h-3.5 w-3.5" /> Vista previa
            </button>
          </div>

          {!contract.is_locked && (
            <button
              type="button"
              onClick={() => persistDraft(contract)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Save className="h-3.5 w-3.5" /> Guardar
            </button>
          )}

          <a
            href={`/api/contracts/${contract.id}/export/pdf`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </a>
          <a
            href={`/api/contracts/${contract.id}/export/docx`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
          >
            <FileText className="h-3.5 w-3.5" /> Word
          </a>
        </div>
      </div>

      {missingVariables.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-neutral-300 bg-neutral-100 px-4 py-2.5 text-xs text-neutral-900 dark:border-neutral-300 dark:bg-neutral-100 dark:text-neutral-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Variables sin rellenar ({missingVariables.length}):{" "}
            <strong>{missingVariables.map((v) => `{{${v}}}`).join(", ")}</strong>
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          {mode === "edit" ? (
            <ContractEditor
              key={editorKey}
              content={contract.content_json}
              pageSize={contract.page_size}
              editable={!contract.is_locked}
              autoClauseNumbers={autoClauseNumbers}
              onToggleClauseNumbers={() => setAutoClauseNumbers((p) => !p)}
              customVariableKeys={Object.keys(contract.variables_values ?? {})}
              title={contract.title}
              companyName={
                contract.variables_values?.empresa_nombre ||
                profile?.legal_name ||
                "Prismeton"
              }
              logoUrl={logoUrl}
              accentColor={
                contract.theme === "prismeton"
                  ? profile?.brand_settings?.accentColor ?? "#171717"
                  : "#171717"
              }
              includeLegalNotice={contract.include_legal_notice}
              includeSignatures={sections.signatures !== false}
              signatureSlots={signatureSlots}
              coverPage={{
                enabled: Boolean(sections.cover_page),
                title: contract.title,
                subtitle: contract.variables_values?.portada_subtitulo,
                label: contract.variables_values?.portada_etiqueta,
                companyName:
                  contract.variables_values?.empresa_nombre ||
                  profile?.legal_name ||
                  "Prismeton",
                clientName: contract.variables_values?.cliente_nombre,
                clientCompany: contract.variables_values?.cliente_empresa,
                dateText: contract.variables_values?.fecha_actual,
                logoUrl,
              }}
              onChange={(doc: TipTapDocument) =>
                scheduleAutoSave({ ...contract, content_json: doc })
              }
            />
          ) : (
            <ContractPreview
              title={contract.title}
              content={contract.content_json}
              variables={contract.variables_values ?? {}}
              pageSize={contract.page_size}
              theme={contract.theme}
              includeLegalNotice={contract.include_legal_notice}
              includeCoverPage={Boolean(sections.cover_page)}
              includeSignatures={sections.signatures !== false}
              autoClauseNumbers={autoClauseNumbers}
              logoUrl={logoUrl}
              brandSettings={profile?.brand_settings}
            />
          )}
        </div>

        {/* Panel lateral derecho (scroll independiente) */}
        <aside className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1">
          {/* Flujo de firma remota */}
          <SigningFlowPanel
            contract={contract}
            hasDefaultSignature={Boolean(profile?.default_signature_path)}
            defaultAdminName={profile?.representative_name || profile?.legal_name || "Prismeton"}
            missingVariables={missingVariables}
            onContractUpdated={(updated) => setContract(updated)}
          />

          {/* Asistente IA */}
          <AIAssistPanel
            contractDoc={contract.content_json}
            country={contract.country}
            language={contract.language}
            disabled={contract.is_locked}
            onInsertText={handleInsertAIText}
          />

          {/* Clasificación: Carpeta y Destinatario */}
          <div className="space-y-2.5 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Carpeta y Destinatario
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-neutral-500">Carpeta</label>
                <select
                  disabled={contract.is_locked}
                  value={contract.folder_id ?? ""}
                  onChange={(e) =>
                    scheduleAutoSave({
                      ...contract,
                      folder_id: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                >
                  <option value="">Sin carpeta</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-neutral-500">Dirigido a</label>
                <select
                  disabled={contract.is_locked}
                  value={getDocumentAudience(contract.variables_values)}
                  onChange={(e) =>
                    scheduleAutoSave({
                      ...contract,
                      variables_values: {
                        ...(contract.variables_values ?? {}),
                        [DOC_AUDIENCE_VAR_KEY]: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                >
                  <option value="client">Cliente</option>
                  <option value="employee">Empleado</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-500">
                Modo de firma
              </label>
              <select
                disabled={contract.is_locked}
                value={getSignatureMode(contract.variables_values)}
                onChange={(e) =>
                  scheduleAutoSave({
                    ...contract,
                    variables_values: {
                      ...(contract.variables_values ?? {}),
                      [DOC_SIGNATURE_MODE_VAR_KEY]: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
              >
                <option value="multi">2 o más firmas (yo y otros)</option>
                <option value="solo">Solo mi firma (sin enviar correo)</option>
              </select>
            </div>
          </div>

          {/* Cliente vinculado */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white">
              <Users className="h-4 w-4 text-neutral-900" />
              Cliente vinculado
            </h2>
            <select
              disabled={contract.is_locked}
              value={contract.client_id ?? ""}
              onChange={(e) => handleSelectClient(e.target.value)}
              className="w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
            >
              <option value="">Seleccionar de libreta...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.company_name ? `(${c.company_name})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Variables */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white">
                <Braces className="h-4 w-4 text-neutral-900" />
                Variables
              </h2>
              <button
                type="button"
                disabled={contract.is_locked}
                onClick={applyCompanyVariables}
                className="text-[11px] font-medium text-neutral-900 hover:underline disabled:opacity-40"
              >
                Cargar perfil
              </button>
            </div>

            {usedVariables.length === 0 ? (
              <p className="text-xs text-neutral-500">
                Inserta variables usando el botón <strong>Variable</strong> del editor.
              </p>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {usedVariables.map((key) => (
                  <div key={key}>
                    <label className="mb-1 block font-mono text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                      {`{{${key}}}`}
                    </label>
                    <input
                      type="text"
                      disabled={contract.is_locked}
                      value={contract.variables_values?.[key] ?? ""}
                      placeholder={`Valor para ${key}`}
                      onChange={(e) =>
                        scheduleAutoSave({
                          ...contract,
                          variables_values: {
                            ...(contract.variables_values ?? {}),
                            [key]: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Jurisdicción, idioma y diseño */}
          <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white">
              <Globe className="h-4 w-4 text-neutral-900" />
              Jurisdicción, Idioma y Diseño
            </h2>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-neutral-500">País</label>
                <select
                  disabled={contract.is_locked}
                  value={contract.country}
                  onChange={(e) =>
                    scheduleAutoSave({ ...contract, country: e.target.value })
                  }
                  className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-neutral-500">Idioma</label>
                <select
                  disabled={contract.is_locked}
                  value={contract.language}
                  onChange={(e) =>
                    scheduleAutoSave({ ...contract, language: e.target.value })
                  }
                  className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!contract.is_locked && (
              <button
                type="button"
                onClick={handleApplyJurisdiction}
                className="w-full rounded-lg border border-neutral-400 bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-neutral-100 dark:border-neutral-400 dark:bg-neutral-100 dark:text-neutral-900"
              >
                Actualizar cláusula de jurisdicción
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-neutral-500">Hoja</label>
                <select
                  disabled={contract.is_locked}
                  value={contract.page_size}
                  onChange={(e) =>
                    scheduleAutoSave({
                      ...contract,
                      page_size: e.target.value as PageSize,
                    })
                  }
                  className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                >
                  <option value="A4">A4</option>
                  <option value="LETTER">Carta</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-neutral-500">Diseño</label>
                <select
                  disabled={contract.is_locked}
                  value={contract.theme}
                  onChange={(e) =>
                    scheduleAutoSave({
                      ...contract,
                      theme: e.target.value as ContractTheme,
                    })
                  }
                  className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                >
                  <option value="corporate">Corporativo</option>
                  <option value="modern">Moderno</option>
                  <option value="prismeton">Prismeton</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 pt-1 text-xs text-neutral-700 dark:text-neutral-300">
              <input
                type="checkbox"
                disabled={contract.is_locked}
                checked={Boolean(sections.cover_page)}
                onChange={(e) =>
                  scheduleAutoSave({
                    ...contract,
                    optional_sections: {
                      ...sections,
                      cover_page: e.target.checked,
                    },
                  })
                }
                className="rounded border-neutral-300"
              />
              Incluir hoja de portada (Página 1)
            </label>

            {sections.cover_page && (
              <div className="space-y-2">
                <div>
                  <label className="mb-1 block text-[11px] text-neutral-500">
                    Tipo / Etiqueta de portada
                  </label>
                  <input
                    type="text"
                    disabled={contract.is_locked}
                    value={contract.variables_values?.portada_etiqueta ?? ""}
                    placeholder="Ej. Constancia, Certificación, Acuerdo..."
                    onChange={(e) =>
                      scheduleAutoSave({
                        ...contract,
                        variables_values: {
                          ...(contract.variables_values ?? {}),
                          portada_etiqueta: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-neutral-500">
                    Subtítulo de portada
                  </label>
                  <input
                    type="text"
                    disabled={contract.is_locked}
                    value={contract.variables_values?.portada_subtitulo ?? ""}
                    placeholder="Ej. Propuesta y Acuerdo Comercial"
                    onChange={(e) =>
                      scheduleAutoSave({
                        ...contract,
                        variables_values: {
                          ...(contract.variables_values ?? {}),
                          portada_subtitulo: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 pt-1 text-xs text-neutral-700 dark:text-neutral-300">
              <input
                type="checkbox"
                disabled={contract.is_locked}
                checked={contract.include_legal_notice}
                onChange={(e) =>
                  scheduleAutoSave({
                    ...contract,
                    include_legal_notice: e.target.checked,
                  })
                }
                className="rounded border-neutral-300"
              />
              Incluir aviso legal en el pie
            </label>
          </div>

          {/* Firmas del documento (agregar, quitar y configurar cargo) */}
          <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white">
                <PenTool className="h-4 w-4 text-neutral-900" />
                Firmas del documento
              </h2>
              <label className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                <input
                  type="checkbox"
                  disabled={contract.is_locked}
                  checked={sections.signatures !== false}
                  onChange={(e) =>
                    scheduleAutoSave({
                      ...contract,
                      optional_sections: {
                        ...sections,
                        signatures: e.target.checked,
                      },
                    })
                  }
                  className="rounded border-neutral-300"
                />
                Mostrar
              </label>
            </div>

            {sections.signatures !== false && (
              <div className="space-y-2.5">
                {signatureSlots.map((slot, idx) => (
                  <div
                    key={slot.id}
                    className="space-y-1.5 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                        Firma #{idx + 1}
                        {slot.binding === "client"
                          ? " · Cliente"
                          : slot.binding === "admin"
                          ? " · Empresa"
                          : ""}
                      </span>
                      <button
                        type="button"
                        disabled={contract.is_locked}
                        title="Quitar firma"
                        onClick={() =>
                          updateSignatureSlots(
                            signatureSlots.filter((s) => s.id !== slot.id)
                          )
                        }
                        className="rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-900 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      disabled={contract.is_locked}
                      value={slot.name}
                      placeholder="Nombre del firmante (arriba)"
                      onChange={(e) =>
                        updateSignatureSlots(
                          signatureSlots.map((s) =>
                            s.id === slot.id ? { ...s, name: e.target.value } : s
                          )
                        )
                      }
                      className="w-full rounded border border-neutral-200 bg-white px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                    />
                    <input
                      type="text"
                      disabled={contract.is_locked}
                      value={slot.role}
                      placeholder="Cargo o de qué firma (abajo)"
                      onChange={(e) =>
                        updateSignatureSlots(
                          signatureSlots.map((s) =>
                            s.id === slot.id ? { ...s, role: e.target.value } : s
                          )
                        )
                      }
                      className="w-full rounded border border-neutral-200 bg-white px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                    />
                  </div>
                ))}

                {!contract.is_locked && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSignatureSlots([
                        ...signatureSlots,
                        {
                          id: `sig-${Date.now()}`,
                          name: `Firmante ${signatureSlots.length + 1}`,
                          role: "Testigo / Cargo",
                          binding: "custom",
                        },
                      ])
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Agregar firma
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Elementos opcionales del contrato */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white">
              <SlidersHorizontal className="h-4 w-4 text-neutral-900" />
              Elementos opcionales
            </h2>
            <div className="grid grid-cols-1 gap-1.5">
              {OPTIONAL_SECTION_LABELS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between text-xs text-neutral-700 dark:text-neutral-300"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={contract.is_locked}
                    checked={Boolean(sections[item.key])}
                    onChange={(e) =>
                      scheduleAutoSave({
                        ...contract,
                        optional_sections: {
                          ...sections,
                          [item.key]: e.target.checked,
                        },
                      })
                    }
                    className="rounded border-neutral-300"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-neutral-200 bg-neutral-100 p-3 text-[11px] text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{LEGAL_NOTICE_TEXT}</span>
          </div>
        </aside>
      </div>

      {versionsOpen && (
        <VersionsModal
          contract={contract}
          onClose={() => setVersionsOpen(false)}
          onContractUpdated={(updated) => {
            setContract(updated);
            setEditorKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}
