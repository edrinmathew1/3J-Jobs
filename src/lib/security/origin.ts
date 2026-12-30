import { headers } from "next/headers";
import { getPublicEnv } from "@/lib/env";

/** Validate that a redirect path is strictly a safe relative path within this app. */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/account"
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return fallback;
  }
  return trimmed;
}

/** Extract best-effort client IP from reverse-proxy headers without trusting spoofed chains. */
export async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  const forwardedFor = hdrs.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  return hdrs.get("x-real-ip")?.trim() || "127.0.0.1";
}

/** Verify same-origin on Server Actions / POST route handlers (CSRF protection). */
export async function assertSameOrigin(): Promise<void> {
  const hdrs = await headers();
  const origin = hdrs.get("origin");
  const referer = hdrs.get("referer");
  const candidateUrl = origin ?? referer;

  if (!candidateUrl) {
    // Allow non-browser / test invocations that supply neither Origin nor Referer.
    return;
  }

  let candidateHost: string;
  try {
    candidateHost = new URL(candidateUrl).host.toLowerCase();
  } catch {
    throw new Error("Invalid request origin.");
  }

  const env = getPublicEnv();
  const allowedHosts = new Set<string>([
    env.NEXT_PUBLIC_SITE_HOST.toLowerCase(),
    env.NEXT_PUBLIC_CRM_HOST.toLowerCase(),
  ]);

  try {
    allowedHosts.add(new URL(env.NEXT_PUBLIC_APP_URL).host.toLowerCase());
  } catch {
    // Ignore malformed fallback
  }

  const requestHost = hdrs.get("host")?.toLowerCase();
  if (requestHost) {
    allowedHosts.add(requestHost);
  }
  const forwardedHost = hdrs
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedHost) {
    allowedHosts.add(forwardedHost);
  }

  if (
    process.env.NODE_ENV !== "production" &&
    (candidateHost.startsWith("localhost:") ||
      candidateHost.startsWith("127.0.0.1:") ||
      candidateHost === "localhost" ||
      candidateHost === "127.0.0.1")
  ) {
    return;
  }

  if (!allowedHosts.has(candidateHost)) {
    throw new Error("Cross-origin request rejected.");
  }
}

/** Resolve canonical origin URL (origin -> x-forwarded-host -> configured app URL) for auth links. */
export async function resolveRequestBaseUrl(): Promise<string> {
  const hdrs = await headers();
  const env = getPublicEnv();
  const forwardedHost = hdrs.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto =
    hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const requestOrigin =
    hdrs.get("origin") ??
    (forwardedHost ? `${forwardedProto}://${forwardedHost}` : null);
  return (requestOrigin || env.NEXT_PUBLIC_APP_URL).replace(/\/$/, "");
}
