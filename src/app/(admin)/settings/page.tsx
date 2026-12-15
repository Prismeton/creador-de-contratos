"use client";

import React, { useEffect, useState } from "react";
import { Save, Upload, Loader2, CheckCircle2, AlertCircle, Building2 } from "lucide-react";

interface ProfileForm {
  legal_name: string;
  representative_name: string;
  tax_id: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  payment_details: string;
  default_expiration_days: number;
  default_reminder_days: number;
  brand_settings: {
    primaryColor: string;
    accentColor: string;
    fontFamily: string;
  };
}

const INITIAL_FORM: ProfileForm = {
  legal_name: "Prismeton",
  representative_name: "",
  tax_id: "",
  address: "",
  email: "",
  phone: "",
  website: "",
  payment_details: "",
  default_expiration_days: 14,
  default_reminder_days: 3,
  brand_settings: {
    primaryColor: "#0f172a",
    accentColor: "#2563eb",
    fontFamily: "Inter",
  },
};

export default function SettingsPage() {
  const [form, setForm] = useState<ProfileForm>(INITIAL_FORM);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<"logo" | "signature" | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.profile) {
          setForm({
            legal_name: data.profile.legal_name ?? "Prismeton",
            representative_name: data.profile.representative_name ?? "",
            tax_id: data.profile.tax_id ?? "",
            address: data.profile.address ?? "",
            email: data.profile.email ?? "",
            phone: data.profile.phone ?? "",
            website: data.profile.website ?? "",
            payment_details: data.profile.payment_details ?? "",
            default_expiration_days: data.profile.default_expiration_days ?? 14,
            default_reminder_days: data.profile.default_reminder_days ?? 3,
            brand_settings: data.profile.brand_settings ?? INITIAL_FORM.brand_settings,
          });
        }
        setLogoUrl(data.logoUrl ?? null);
        setSignatureUrl(data.signatureUrl ?? null);
      })
      .catch(() => {
        if (active) {
          setFeedback({ type: "err", text: "No se pudo cargar el perfil de empresa." });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "Error al guardar." });
      } else {
        setFeedback({ type: "ok", text: "Perfil de empresa guardado correctamente." });
      }
    } catch {
      setFeedback({ type: "err", text: "Error de red al guardar." });
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (kind: "logo" | "signature", file: File | undefined) => {
    if (!file) return;
    setUploadingKind(kind);
    setFeedback(null);

    const body = new FormData();
    body.append("file", file);
    body.append("kind", kind);

    try {
      const res = await fetch("/api/settings/upload", {
        method: "POST",
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "Error al subir imagen." });
      } else {
        if (kind === "logo") setLogoUrl(data.url);
        else setSignatureUrl(data.url);
        setFeedback({
          type: "ok",
          text: kind === "logo" ? "Logo actualizado." : "Firma predeterminada actualizada.",
        });
      }
    } catch {
      setFeedback({ type: "err", text: "Error de red al subir la imagen." });
    } finally {
      setUploadingKind(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-900" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-900 dark:text-white">
          <Building2 className="h-6 w-6 text-neutral-900" />
          Perfil de Empresa y Ajustes
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Estos datos alimentan automáticamente las variables globales ({"{{empresa_nombre}}"}, etc.) y el tema Prismeton.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${
            feedback.type === "ok"
              ? "border-neutral-300 bg-neutral-100 text-neutral-900 dark:border-neutral-300 dark:bg-neutral-100 dark:text-neutral-900"
              : "border-neutral-400 bg-neutral-100 text-red-800 dark:border-neutral-400 dark:bg-neutral-100 dark:text-neutral-900"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Imágenes: Logo y Firma predeterminada */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Logo de Prismeton
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            PNG, JPEG o WebP (máx. 2 MB). Se incluye en PDF y Word.
          </p>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-neutral-300 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Logo" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-xs text-neutral-400">Sin logo</span>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800">
              {uploadingKind === "logo" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Subir logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleUpload("logo", e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Firma Predeterminada (Admin)
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Imagen PNG/JPEG/WebP para firmar contratos rápidamente.
          </p>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-neutral-300 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800">
              {signatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={signatureUrl}
                  alt="Firma"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-neutral-400">Sin firma</span>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800">
              {uploadingKind === "signature" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Subir firma
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleUpload("signature", e.target.files?.[0])}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Formulario de datos legales y de marca */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Nombre legal de la empresa *
            </label>
            <input
              type="text"
              required
              value={form.legal_name}
              onChange={(e) => setForm({ ...form, legal_name: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Representante legal
            </label>
            <input
              type="text"
              value={form.representative_name}
              onChange={(e) => setForm({ ...form, representative_name: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              RFC / NIF / ID Fiscal
            </label>
            <input
              type="text"
              value={form.tax_id}
              onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Correo de contacto
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Teléfono
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Sitio web
            </label>
            <input
              type="text"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Dirección fiscal / comercial
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Datos de cuenta de pago (CLABE, IBAN, Banco, PayPal, etc.)
          </label>
          <textarea
            rows={2}
            value={form.payment_details}
            onChange={(e) => setForm({ ...form, payment_details: e.target.value })}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>

        <div className="grid gap-4 border-t border-neutral-200 pt-4 dark:border-neutral-800 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Color primario (Prismeton)
            </label>
            <input
              type="color"
              value={form.brand_settings.primaryColor}
              onChange={(e) =>
                setForm({
                  ...form,
                  brand_settings: { ...form.brand_settings, primaryColor: e.target.value },
                })
              }
              className="h-9 w-full cursor-pointer rounded border border-neutral-300 dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Color acento (Prismeton)
            </label>
            <input
              type="color"
              value={form.brand_settings.accentColor}
              onChange={(e) =>
                setForm({
                  ...form,
                  brand_settings: { ...form.brand_settings, accentColor: e.target.value },
                })
              }
              className="h-9 w-full cursor-pointer rounded border border-neutral-300 dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Expiración de enlace (días)
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={form.default_expiration_days}
              onChange={(e) =>
                setForm({ ...form, default_expiration_days: Number(e.target.value) || 14 })
              }
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Recordatorio cada (días)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={form.default_reminder_days}
              onChange={(e) =>
                setForm({ ...form, default_reminder_days: Number(e.target.value) || 3 })
              }
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar cambios
          </button>
        </div>
      </form>
    </div>
  );
}
