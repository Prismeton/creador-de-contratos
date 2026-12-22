"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { Client, CompanyProfile, Invoice } from "@/types/database";
import { InvoiceForm } from "@/components/invoices/InvoiceForm";

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`/api/invoices/${id}`).then(async (r) => ({ ok: r.ok, data: await r.json() })),
      fetch("/api/clients").then((r) => r.json()).catch(() => ({ clients: [] })),
    ])
      .then(([invRes, cliData]) => {
        if (!invRes.ok) {
          setError(invRes.data?.error ?? "Factura no encontrada.");
        } else {
          setInvoice(invRes.data.invoice);
          setProfile(invRes.data.profile ?? null);
          setClients(cliData.clients ?? []);
        }
      })
      .catch(() => setError("Error al cargar la factura."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-900 dark:text-white" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-neutral-200 bg-white p-6 text-center dark:border-neutral-800 dark:bg-neutral-900">
        <p className="text-sm font-medium text-neutral-900 dark:text-white">
          {error ?? "Factura no encontrada."}
        </p>
      </div>
    );
  }

  return (
    <InvoiceForm
      mode="edit"
      initialInvoice={invoice}
      clients={clients}
      profile={profile}
    />
  );
}
