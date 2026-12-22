"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { Client, CompanyProfile } from "@/types/database";
import { InvoiceForm } from "@/components/invoices/InvoiceForm";

export default function NewInvoicePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [nextNumber, setNextNumber] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/clients").then((r) => r.json()).catch(() => ({ clients: [] })),
      fetch("/api/settings").then((r) => r.json()).catch(() => ({ profile: null })),
      fetch("/api/invoices").then((r) => r.json()).catch(() => ({ nextNumber: "" })),
    ])
      .then(([cliData, settingsData, invData]) => {
        setClients(cliData.clients ?? []);
        setProfile(settingsData.profile ?? null);
        setNextNumber(invData.nextNumber ?? "");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-900 dark:text-white" />
      </div>
    );
  }

  return (
    <InvoiceForm
      mode="create"
      suggestedNumber={nextNumber}
      clients={clients}
      profile={profile}
    />
  );
}
