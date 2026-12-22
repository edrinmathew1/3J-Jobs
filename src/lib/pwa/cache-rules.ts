export const STATIC_CACHE_NAME = "3j-static-v1";
export const PUBLIC_JOBS_CACHE_NAME = "3j-public-jobs-v1";

const NEVER_CACHE_PATHS = [
  "/admin",
  "/account",
  "/my-applications",
  "/auth",
  "/api",
];

export function isNeverCacheUrl(url: URL): boolean {
  if (url.pathname.includes("/storage/v1/object/sign/")) {
    return true;
  }
  if (url.pathname.endsWith("/apply")) {
    return true;
  }
  return NEVER_CACHE_PATHS.some(
    (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)
  );
}

export function isPublicJobsPage(url: URL): boolean {
  if (url.pathname === "/" || url.pathname === "/jobs") {
    return true;
  }
  if (url.pathname.startsWith("/jobs/") && !url.pathname.endsWith("/apply")) {
    return true;
  }
  return false;
}
