import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy de Next.js 16 para refrescar la sesión de Supabase y proteger
 * las rutas privadas del administrador.
 * Las rutas públicas (/login, /sign/*, /api/sign/*, /api/cron/*) no requieren sesión.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const { pathname } = request.nextUrl;

  // Rutas públicas que no pasan por el gate de sesión admin
  const isPublicRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/sign/") ||
    pathname.startsWith("/api/sign/") ||
    pathname.startsWith("/api/cron/");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Si aún no hay credenciales configuradas, permitir acceso a /login o mostrar aviso en UI
  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const configuredAdmin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const isAuthorized =
    !!user &&
    (!configuredAdmin || user.email?.trim().toLowerCase() === configuredAdmin);

  if (!isPublicRoute && !isAuthorized) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login" && isAuthorized) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
