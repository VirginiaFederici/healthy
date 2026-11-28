/** Paths that work without a session. Everything else requires login. */
export const PUBLIC_PATHS = ["/ingresar", "/registro", "/recuperar", "/auth/"] as const;

export const LOGIN_PATH = "/ingresar";
export const HOME_PATH = "/hoy";
export const ONBOARDING_PATH = "/onboarding";

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) =>
    p.endsWith("/") ? pathname.startsWith(p) : pathname === p || pathname.startsWith(p + "/"),
  );
}

/**
 * Only allow same-site relative redirects ("/hoy"), never "//evil.com" or "https://…".
 * Used for ?next= parameters coming from URLs.
 */
export function safeNextPath(next: string | null | undefined, fallback: string = HOME_PATH) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
