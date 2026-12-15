import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { AdminShell } from "@/components/layout/AdminShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthenticatedAdmin();

  if (!user) {
    redirect("/login");
  }

  return <AdminShell userEmail={user.email ?? "admin@prismeton.com"}>{children}</AdminShell>;
}
