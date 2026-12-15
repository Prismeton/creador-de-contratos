"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, Loader2, Copy, PlusCircle, AlertTriangle } from "lucide-react";
import type { TipTapDocument, TipTapNode } from "@/types/database";

interface AIAssistPanelProps {
  contractDoc: TipTapDocument;
  country: string;
  language: string;
  disabled?: boolean;
  onInsertText: (text: string) => void;
}

function docToPlainText(doc: TipTapDocument): string {
  const parts: string[] = [];
  function walk(n: TipTapNode) {
    if (typeof n.text === "string") parts.push(n.text);
    if (Array.isArray(n.content)) {
      n.content.forEach(walk);
      if (n.type === "paragraph" || n.type === "heading") parts.push("\n");
    }
  }
  walk(doc);
  return parts.join("").slice(0, 8000);
}

export function AIAssistPanel({
  contractDoc,
  country,
  language,
  disabled,
  onInsertText,
}: AIAssistPanelProps) {
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; provider: string } | null>(
    null
  );
  const [inputText, setInputText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d) => setAiStatus(d))
      .catch(() => null);
  }, []);

  const runAssist = async (action: "rewrite" | "simplify" | "translate" | "suggest") => {
    const textToSend =
      action === "suggest" && !inputText.trim()
        ? docToPlainText(contractDoc)
        : inputText.trim();

    if (!textToSend) {
      setError("Pega o escribe primero el texto de la cláusula que deseas procesar.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          text: textToSend,
          targetLanguage: language === "es" ? "en" : "es",
          country,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo procesar la solicitud.");
      } else {
        setResult(data.result ?? "");
      }
    } catch {
      setError("Error de red al consultar el asistente IA.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 dark:text-white">
        <Sparkles className="h-4 w-4 text-neutral-900" />
        Asistente IA de Cláusulas
      </h2>

      {aiStatus && !aiStatus.configured && (
        <div className="flex items-start gap-2 rounded-lg border border-neutral-300 bg-neutral-100 p-2.5 text-[11px] text-neutral-900 dark:border-neutral-300 dark:bg-neutral-100 dark:text-neutral-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Sin API key para <strong>{aiStatus.provider}</strong>. Configúrala en el servidor para habilitar la IA.
          </span>
        </div>
      )}

      <textarea
        rows={3}
        disabled={disabled}
        value={inputText}
        onChange={(e) => setInputText(e.target.value)}
        placeholder="Pega una cláusula aquí para reescribir, simplificar o traducir (o deja vacío para sugerir cláusulas faltantes)..."
        className="w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-800"
      />

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={disabled || loading || (aiStatus !== null && !aiStatus.configured)}
          onClick={() => runAssist("rewrite")}
          className="rounded-lg border border-neutral-200 px-2 py-1.5 text-[11px] font-medium hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Reescribir
        </button>
        <button
          type="button"
          disabled={disabled || loading || (aiStatus !== null && !aiStatus.configured)}
          onClick={() => runAssist("simplify")}
          className="rounded-lg border border-neutral-200 px-2 py-1.5 text-[11px] font-medium hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Simplificar
        </button>
        <button
          type="button"
          disabled={disabled || loading || (aiStatus !== null && !aiStatus.configured)}
          onClick={() => runAssist("translate")}
          className="rounded-lg border border-neutral-200 px-2 py-1.5 text-[11px] font-medium hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Traducir ({language === "es" ? "EN" : "ES"})
        </button>
        <button
          type="button"
          disabled={disabled || loading || (aiStatus !== null && !aiStatus.configured)}
          onClick={() => runAssist("suggest")}
          className="rounded-lg border border-neutral-400 bg-neutral-100 px-2 py-1.5 text-[11px] font-medium text-neutral-900 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-400 dark:bg-neutral-100 dark:text-neutral-900"
        >
          Sugerir cláusulas
        </button>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-900" />
          Procesando con IA...
        </div>
      )}

      {error && <p className="text-[11px] text-neutral-900">{error}</p>}

      {result && (
        <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-700 dark:bg-neutral-950">
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-[11px] text-neutral-700 dark:text-neutral-300">
            {result}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onInsertText(result)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-neutral-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              <PlusCircle className="h-3 w-3" /> Insertar al final
            </button>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(result)}
              className="inline-flex items-center gap-1 rounded border border-neutral-300 px-2 py-1 text-[11px] dark:border-neutral-700"
            >
              <Copy className="h-3 w-3" /> Copiar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
