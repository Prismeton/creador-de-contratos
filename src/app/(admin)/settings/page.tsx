"use client";

import React, { useEffect, useState } from "react";
import { Save, Loader2, CheckCircle2, AlertCircle, Settings, Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/layout/ThemeProvider";

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [expirationDays, setExpirationDays] = useState(14);
  const [reminderDays, setReminderDays] = useState(3);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; provider: string } | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/settings").then((r) => r.json()).catch(() => null),
      fetch("/api/ai/status").then((r) => r.json()).catch(() => null),
    ])
      .then(([settingsData, aiData]) => {
        if (settingsData?.profile) {
          setExpirationDays(settingsData.profile.default_expiration_days ?? 14);
          setReminderDays(settingsData.profile.default_reminder_days ?? 3);
        }
        if (aiData) setAiStatus(aiData);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          default_expiration_days: expirationDays,
          default_reminder_days: reminderDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "No se pudieron guardar los ajustes." });
      } else {
        setFeedback({ type: "ok", text: "Ajustes generales guardados correctamente." });
      }
    } catch {
      setFeedback({ type: "err", text: "Error de red al guardar." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-900 dark:text-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-900 dark:text-white">
          <Settings className="h-6 w-6" />
          Ajustes Generales
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Configuración operativa de enlaces, recordatorios automáticos, apariencia e integraciones de servidor.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-neutral-300 bg-neutral-100 p-3 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white">
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Apariencia */}
      <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Tema del panel de administración
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Alterna entre modo claro y modo oscuro en blanco y negro.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-3.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          {theme === "light" ? (
            <>
              <Moon className="h-4 w-4" /> Cambiar a oscuro
            </>
          ) : (
            <>
              <Sun className="h-4 w-4" /> Cambiar a claro
            </>
          )}
        </button>
      </div>

      {/* Enlaces y Recordatorios */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900"
      >
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
          Enlaces de firma y recordatorios automáticos
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Expiración predeterminada de enlaces (días)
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
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Frecuencia de recordatorios por correo (días)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={reminderDays}
              onChange={(e) => setReminderDays(Number(e.target.value) || 3)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-5 py-2 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar ajustes
          </button>
        </div>
      </form>

      {/* Estado de integraciones en servidor */}
      <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
          Integraciones de servidor (Variables de entorno)
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Por seguridad, las API keys se configuran únicamente en Vercel / <code>.env.local</code> y nunca se muestran en el navegador.
        </p>

        <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
          <div className="flex items-center justify-between px-4 py-3 text-xs">
            <div>
              <p className="font-semibold text-neutral-900 dark:text-white">
                Proveedor de IA ({aiStatus?.provider ?? "anthropic"})
              </p>
              <p className="text-neutral-500">
                Variables: <code>AI_PROVIDER</code> + clave del proveedor
              </p>
            </div>
            <span className="rounded-full border border-neutral-300 bg-neutral-100 px-2.5 py-0.5 font-medium text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white">
              {aiStatus?.configured ? "Configurada" : "Sin API key"}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 text-xs">
            <div>
              <p className="font-semibold text-neutral-900 dark:text-white">
                Envío de correos y recordatorios (Resend + Cron)
              </p>
              <p className="text-neutral-500">
                Variables: <code>RESEND_API_KEY</code>, <code>EMAIL_FROM</code>, <code>CRON_SECRET</code>
              </p>
            </div>
            <span className="rounded-full border border-neutral-300 bg-neutral-100 px-2.5 py-0.5 font-medium text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white">
              Servidor
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
