import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Verifica si un correo está autorizado como administrador.
 * Si ADMIN_EMAIL está definido en el entorno, exige coincidencia exacta (case-insensitive).
 */
export function isAllowedAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!configured) {
    // Si no se configuró ADMIN_EMAIL, cualquier usuario autenticado en Supabase Auth es aceptado
    // (recomendado configurar ADMIN_EMAIL en producción).
    return true;
  }
  return email.trim().toLowerCase() === configured;
}

/**
 * Obtiene el usuario administrador autenticado actual o null si no está autorizado.
 */
export async function getAuthenticatedAdmin() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !isAllowedAdminEmail(user.email)) {
      return null;
    }

    return user;
  } catch {
    return null;
  }
}

/**
 * Exige autenticación de administrador para API Routes.
 * Lanza un error controlado si no hay sesión válida.
 */
export async function requireAdmin() {
  const user = await getAuthenticatedAdmin();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

/**
 * Exige autenticación de administrador y valida la contraseña actual de su cuenta
 * (enviada en el header `x-confirm-password` o en el body JSON `{ password }`).
 */
export async function requireAdminWithPassword(
  request: Request
): Promise<{ ok: true; email: string } | { ok: false; status: number; error: string }> {
  const user = await requireAdmin();
  if (!user.email) {
    return {
      ok: false,
      status: 403,
      error: "No se pudo verificar el correo de la cuenta.",
    };
  }

  let password = "";
  const headerVal = request.headers.get("x-confirm-password");
  if (headerVal) {
    try {
      password = decodeURIComponent(headerVal);
    } catch {
      password = headerVal;
    }
  } else {
    const body = await request.json().catch(() => null);
    if (body && typeof body.password === "string") {
      password = body.password;
    }
  }

  if (!password) {
    return {
      ok: false,
      status: 400,
      error: "Debes ingresar tu contraseña para confirmar la eliminación.",
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      status: 500,
      error: "Supabase no está configurado en el servidor.",
    };
  }

  const verifier = createSupabaseClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await verifier.auth.signInWithPassword({
    email: user.email,
    password,
  });

  if (error || !data.user || data.user.id !== user.id) {
    return {
      ok: false,
      status: 403,
      error: "Contraseña incorrecta.",
    };
  }

  return { ok: true, email: user.email };
}
