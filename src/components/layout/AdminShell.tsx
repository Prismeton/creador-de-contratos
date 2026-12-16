"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FileText,
  PlusCircle,
  Settings,
  Users,
  LayoutTemplate,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Building2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "./ThemeProvider";

interface AdminShellProps {
  userEmail: string;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/contracts/new", label: "Nuevo documento", icon: PlusCircle },
  { href: "/templates", label: "Plantillas", icon: LayoutTemplate },
  { href: "/", label: "Documentos", icon: FileText, exact: true },
  { href: "/clients", label: "Clientes y Equipo", icon: Users },
  { href: "/profile", label: "Perfil", icon: Building2 },
  { href: "/settings", label: "Ajustes", icon: Settings },
];

export function AdminShell({ userEmail, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const renderNav = () => (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                : "text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-4 w-4" />
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-neutral-50 dark:bg-neutral-950">
      {/* Sidebar escritorio fija al alto de pantalla */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex h-14 items-center gap-2.5 border-b border-neutral-200 px-5 dark:border-neutral-800">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-neutral-900 text-white dark:bg-white dark:text-neutral-900">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-neutral-900 dark:text-white">
              Prismeton
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Documentos
            </p>
          </div>
        </div>

        {renderNav()}

        <div className="border-t border-neutral-200 p-4 dark:border-neutral-800">
          <div className="mb-3 truncate text-xs text-neutral-500 dark:text-neutral-400">
            {userEmail}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              title="Cambiar tema"
            >
              {theme === "light" ? (
                <>
                  <Moon className="h-3.5 w-3.5" /> Oscuro
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" /> Claro
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center justify-center rounded-lg border border-neutral-200 p-1.5 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-100 dark:hover:text-neutral-900"
              title="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Contenedor principal */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Header móvil */}
        <header className="flex h-14 items-center justify-between border-b border-neutral-200 bg-white px-4 dark:border-neutral-800 dark:bg-neutral-900 lg:hidden">
          <span className="text-sm font-bold text-neutral-900 dark:text-white">
            Prismeton · Documentos
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-neutral-600 dark:text-neutral-300"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-2 text-neutral-600 dark:text-neutral-300"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 lg:hidden">
            {renderNav()}
            <div className="border-t border-neutral-200 px-4 py-3 dark:border-neutral-800">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 text-sm text-neutral-900 dark:text-neutral-900"
              >
                <LogOut className="h-4 w-4" /> Cerrar sesión ({userEmail})
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
