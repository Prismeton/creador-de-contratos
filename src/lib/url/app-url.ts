/**
 * Obtiene la URL base real de la aplicación.
 * Prioriza el origen del `Request` actual (headers `x-forwarded-host`/`host`)
 * para evitar generar enlaces con un `NEXT_PUBLIC_APP_URL` obsoleto (ej. viejo .vercel.app).
 */
export function getAppBaseUrl(request?: Request): string {
  if (request) {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host")?.trim();
    if (host) {
      const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const proto =
        forwardedProto ||
        (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
      return `${proto}://${host}`.replace(/\/$/, "");
    }
    try {
      return new URL(request.url).origin.replace(/\/$/, "");
    } catch {
      // continuar al fallback
    }
  }

  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000"
  );
}
