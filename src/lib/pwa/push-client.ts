export interface ForegroundNotificationPayload {
  id?: string;
  title: string;
  message: string;
  href?: string;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isTouchMac =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/.test(ua) || isTouchMac;
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

export function supportsWebPush(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  return (
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

async function getReadyServiceWorkerRegistration(
  timeoutMs = 3000
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (!existing) return null;

    const reg = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<ServiceWorkerRegistration | null>((resolve) =>
        setTimeout(() => resolve(existing), timeoutMs)
      ),
    ]);
    return reg;
  } catch {
    return null;
  }
}

/**
 * Show an OS-level notification cleanly across Desktop, Android Chrome, and iOS Home Screen PWAs.
 * Android Chrome throws on `new Notification(...)` and requires `ServiceWorkerRegistration.showNotification()`.
 */
export async function showForegroundBrowserNotification(
  payload: ForegroundNotificationPayload
): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    window.Notification.permission !== "granted"
  ) {
    return false;
  }

  const options: NotificationOptions = {
    body: payload.message,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: payload.id || "3j-job-update",
    data: { url: payload.href || "/my-applications" },
  };

  const reg = await getReadyServiceWorkerRegistration(2000);
  if (reg && typeof reg.showNotification === "function") {
    try {
      await reg.showNotification(payload.title, options);
      return true;
    } catch {
      // Fall through to window.Notification if SW showNotification rejects
    }
  }

  try {
    new window.Notification(payload.title, options);
    return true;
  } catch {
    return false;
  }
}

function serializePushSubscription(sub: PushSubscription) {
  const json = sub.toJSON();
  const p256dh = json.keys?.p256dh ?? "";
  const auth = json.keys?.auth ?? "";
  if (!sub.endpoint || !p256dh || !auth) {
    return null;
  }
  return {
    endpoint: sub.endpoint,
    keys: { p256dh, auth },
  };
}

export async function subscribeDeviceToWebPush(
  vapidPublicKey: string | undefined
): Promise<{ subscribed: boolean; reason?: string }> {
  if (!supportsWebPush()) {
    return { subscribed: false, reason: "unsupported" };
  }
  if (!vapidPublicKey) {
    return { subscribed: false, reason: "missing_vapid" };
  }
  if (window.Notification.permission !== "granted") {
    return { subscribed: false, reason: "permission_not_granted" };
  }

  const reg = await getReadyServiceWorkerRegistration();
  if (!reg?.pushManager) {
    return { subscribed: false, reason: "service_worker_unavailable" };
  }

  try {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const appServerKey = urlBase64ToUint8Array(vapidPublicKey.trim());
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey as BufferSource,
      });
    }

    const body = serializePushSubscription(sub);
    if (!body) {
      return { subscribed: false, reason: "invalid_subscription" };
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      return { subscribed: false, reason: "server_error" };
    }

    return { subscribed: true };
  } catch {
    return { subscribed: false, reason: "subscribe_failed" };
  }
}

export async function unsubscribeDeviceFromWebPush(): Promise<void> {
  if (!supportsWebPush()) return;
  try {
    const reg = await getReadyServiceWorkerRegistration(1500);
    const sub = await reg?.pushManager?.getSubscription();
    const endpoint = sub?.endpoint;
    if (sub) {
      await sub.unsubscribe().catch(() => false);
    }
    if (endpoint) {
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      }).catch(() => undefined);
    }
  } catch {
    // Non-blocking cleanup on sign-out
  }
}
