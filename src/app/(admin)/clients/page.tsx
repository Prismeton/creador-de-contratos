"use client";

import React, { useEffect, useState } from "react";
import {
  Users,
  Briefcase,
  Plus,
  Edit3,
  Trash2,
  Loader2,
  X,
  Save,
  Mail,
  Building,
} from "lucide-react";
import type { Client } from "@/types/database";
import { PasswordConfirmModal } from "@/components/layout/PasswordConfirmModal";

type ContactTab = "client" | "employee";

interface ClientForm {
  id?: string;
  contactType: ContactTab;
  name: string;
  company_name: string;
  email: string;
  phone: string;
  address: string;
  tax_id: string;
  notes: string;
  custom_variables?: Record<string, string>;
}

const EMPTY_FORM = (contactType: ContactTab): ClientForm => ({
  contactType,
  name: "",
  company_name: "",
  email: "",
  phone: "",
  address: "",
  tax_id: "",
  notes: "",
});

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [activeTab, setActiveTab] = useState<ContactTab>("client");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<ClientForm | null>(null);
  const [saving, setSaving] = useState(false);

  const loadClients = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/clients");
      const data = await res.json();
      if (res.ok) setClients(data.clients ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const url = form.id ? `/api/clients/${form.id}` : "/api/clients";
      const method = form.id ? "PATCH" : "POST";
      const payload = {
        name: form.name,
        company_name: form.company_name,
        email: form.email,
        phone: form.phone,
        address: form.address,
        tax_id: form.tax_id,
        notes: form.notes,
        custom_variables: {
          ...(form.custom_variables ?? {}),
          _contact_type: form.contactType,
        },
      };
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setForm(null);
        await loadClients();
      }
    } finally {
      setSaving(false);
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);

  const handleDelete = (client: Client) => {
    setDeleteTarget(client);
  };

  const handleConfirmDelete = async (password: string): Promise<string | null> => {
    if (!deleteTarget) return null;
    const res = await fetch(`/api/clients/${deleteTarget.id}`, {
      method: "DELETE",
      headers: { "x-confirm-password": encodeURIComponent(password) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return data.error ?? "No se pudo eliminar.";
    }
    setClients((prev) => prev.filter((c) => c.id !== deleteTarget.id));
    setDeleteTarget(null);
    return null;
  };

  const clientCount = clients.filter(
    (c) => c.custom_variables?._contact_type !== "employee"
  ).length;
  const employeeCount = clients.filter(
    (c) => c.custom_variables?._contact_type === "employee"
  ).length;

  const filtered = clients
    .filter((c) =>
      activeTab === "employee"
        ? c.custom_variables?._contact_type === "employee"
        : c.custom_variables?._contact_type !== "employee"
    )
    .filter(
      (c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.company_name.toLowerCase().includes(search.toLowerCase()) ||
        c.email.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-900 dark:text-white">
            <Users className="h-6 w-6 text-neutral-900" />
            Clientes y Colaboradores
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Administra tus clientes y el equipo de la agencia para autocompletar cualquier documento.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm(EMPTY_FORM(activeTab))}
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4" />
          {activeTab === "employee" ? "Nuevo colaborador" : "Nuevo cliente"}
        </button>
      </div>

      {/* Pestañas Clientes / Colaboradores */}
      <div className="flex w-fit rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900">
        <button
          type="button"
          onClick={() => setActiveTab("client")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "client"
              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Clientes ({clientCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("employee")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "employee"
              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" />
          Colaboradores / Empleados ({employeeCount})
        </button>
      </div>

      <input
        type="text"
        placeholder={
          activeTab === "employee"
            ? "Buscar colaborador por nombre, cargo o correo..."
            : "Buscar cliente por nombre, empresa o correo..."
        }
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-md rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
      />

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                {form.id
                  ? form.contactType === "employee"
                    ? "Editar colaborador"
                    : "Editar cliente"
                  : form.contactType === "employee"
                  ? "Nuevo colaborador"
                  : "Nuevo cliente"}
              </h2>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="rounded p-1 text-neutral-400 hover:text-neutral-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Nombre completo *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {form.contactType === "employee" ? "Cargo / Puesto" : "Empresa"}
                </label>
                <input
                  type="text"
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Correo electrónico</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Teléfono</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {form.contactType === "employee"
                    ? "Documento / Cédula / ID"
                    : "RFC / NIF / ID Fiscal"}
                </label>
                <input
                  type="text"
                  value={form.tax_id}
                  onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Dirección</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Notas internas</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setForm(null)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium dark:border-neutral-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-900" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white py-14 text-center dark:border-neutral-700 dark:bg-neutral-900">
          <Users className="mx-auto mb-2 h-8 w-8 text-neutral-400" />
          <p className="text-sm text-neutral-500">No hay clientes registrados aún.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div>
                <h2 className="text-base font-bold text-neutral-900 dark:text-white">
                  {c.name}
                </h2>
                {c.company_name && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                    <Building className="h-3.5 w-3.5 text-neutral-400" />
                    {c.company_name}
                  </p>
                )}
                {c.email && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                    <Mail className="h-3.5 w-3.5 text-neutral-400" />
                    {c.email}
                  </p>
                )}
              </div>

              <div className="mt-4 flex justify-end gap-1 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      id: c.id,
                      contactType:
                        c.custom_variables?._contact_type === "employee"
                          ? "employee"
                          : "client",
                      name: c.name,
                      company_name: c.company_name,
                      email: c.email,
                      phone: c.phone,
                      address: c.address,
                      tax_id: c.tax_id,
                      notes: c.notes,
                      custom_variables: c.custom_variables,
                    })
                  }
                  className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Editar"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c)}
                  className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
                  title="Eliminar"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <PasswordConfirmModal
        open={deleteTarget !== null}
        title={
          deleteTarget?.custom_variables?._contact_type === "employee"
            ? "Eliminar colaborador"
            : "Eliminar cliente"
        }
        description={
          deleteTarget
            ? `¿Eliminar a "${deleteTarget.name}" del directorio?`
            : ""
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
