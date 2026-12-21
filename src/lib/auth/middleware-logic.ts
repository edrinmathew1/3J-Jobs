export interface HostRouteDecision {
  kind: "next" | "rewrite" | "not_found";
  pathname?: string;
}

/**
 * Resolve host-based routing between the public portal (jobs.*) and CRM (crm.*).
 * In local development (localhost / 127.0.0.1), both / and /admin remain directly reachable.
 */
export function resolveHostRouting(params: {
  host: string | null;
  pathname: string;
  siteHost: string;
  crmHost: string;
}): HostRouteDecision {
  const cleanHost = (params.host ?? "").split(":")[0]?.toLowerCase() ?? "";
  const { pathname, siteHost, crmHost } = params;

  const isLocal =
    cleanHost === "localhost" || cleanHost === "127.0.0.1" || cleanHost === "";

  if (isLocal) {
    return { kind: "next" };
  }

  if (cleanHost === crmHost.toLowerCase()) {
    if (
      pathname.startsWith("/_next") ||
      pathname.startsWith("/api") ||
      pathname.startsWith("/auth") ||
      pathname === "/favicon.ico"
    ) {
      return { kind: "next" };
    }
    if (!pathname.startsWith("/admin")) {
      const target = pathname === "/" ? "/admin" : `/admin${pathname}`;
      return { kind: "rewrite", pathname: target };
    }
    return { kind: "next" };
  }

  if (cleanHost === siteHost.toLowerCase()) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return { kind: "not_found" };
    }
  }

  return { kind: "next" };
}

export function isCandidateProtectedPath(pathname: string): boolean {
  return (
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/my-applications" ||
    pathname.startsWith("/my-applications/")
  );
}

export function isAdminProtectedPath(pathname: string): boolean {
  if (pathname === "/admin/login" || pathname === "/admin/2fa") {
    return false;
  }
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
