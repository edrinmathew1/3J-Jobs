/// <reference lib="webworker" />

import type {
  PrecacheEntry,
  RuntimeCaching,
  SerwistGlobalConfig,
} from "serwist";
import {
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  Serwist,
} from "serwist";
import {
  PUBLIC_JOBS_CACHE_NAME,
  STATIC_CACHE_NAME,
  isNeverCacheUrl,
  isPublicJobsPage,
} from "@/lib/pwa/cache-rules";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const runtimeCaching: RuntimeCaching[] = [
  // 1. Explicitly bypass cache for sensitive routes, personal APIs, and signed URLs.
  {
    matcher: ({ url }) => isNeverCacheUrl(url),
    handler: new NetworkOnly(),
  },
  // 2. Cache static Next.js build assets and PWA icons/screenshots.
  {
    matcher: ({ url, sameOrigin }) =>
      sameOrigin &&
      (url.pathname.startsWith("/_next/static/") ||
        url.pathname.startsWith("/icons/") ||
        url.pathname.startsWith("/screenshots/") ||
        url.pathname === "/manifest.webmanifest"),
    handler: new CacheFirst({
      cacheName: STATIC_CACHE_NAME,
      plugins: [
        new ExpirationPlugin({
          maxEntries: 80,
          maxAgeSeconds: 30 * 24 * 60 * 60,
        }),
      ],
    }),
  },
  // 3. Cache ONLY public job pages (/, /jobs, /jobs/[slug]) with NetworkFirst.
  {
    matcher: ({ request, url, sameOrigin }) =>
      sameOrigin && request.method === "GET" && isPublicJobsPage(url),
    handler: new NetworkFirst({
      cacheName: PUBLIC_JOBS_CACHE_NAME,
      networkTimeoutSeconds: 4,
      plugins: [
        new ExpirationPlugin({
          maxEntries: 40,
          maxAgeSeconds: 24 * 60 * 60,
        }),
      ],
    }),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_RUNTIME_CACHES") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key === PUBLIC_JOBS_CACHE_NAME)
              .map((key) => caches.delete(key))
          )
        )
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload: {
    title?: string;
    message?: string;
    href?: string;
    tag?: string;
  } = {};

  try {
    payload = event.data.json() as typeof payload;
  } catch {
    payload = {
      title: "3J Infotech Careers",
      message: event.data.text(),
    };
  }

  const title = payload.title?.trim() || "3J Infotech Careers";
  const body = payload.message?.trim() || "You have a new application update.";
  const url = payload.href?.trim() || "/my-applications";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.tag || "3j-job-update",
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath =
    (event.notification.data as { url?: string } | undefined)?.url ||
    "/my-applications";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          if (
            client.url.startsWith(self.location.origin) &&
            "focus" in client
          ) {
            await client.focus();
            if ("navigate" in client) {
              await (client as WindowClient).navigate(targetUrl);
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          await self.clients.openWindow(targetUrl);
        }
      })
  );
});

serwist.addEventListeners();
