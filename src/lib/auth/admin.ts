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
