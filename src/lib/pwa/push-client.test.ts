// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  showForegroundBrowserNotification,
  urlBase64ToUint8Array,
} from "./push-client";

describe("PWA push-client helpers", () => {
  const originalNotification = window.Notification;
  const originalSwDescriptor = Object.getOwnPropertyDescriptor(
    navigator,
    "serviceWorker"
  );

  afterEach(() => {
    Object.defineProperty(window, "Notification", {
      value: originalNotification,
      configurable: true,
    });
    if (originalSwDescriptor) {
      Object.defineProperty(navigator, "serviceWorker", originalSwDescriptor);
    }
  });

  it("decodes URL-safe Base64 VAPID keys to Uint8Array", () => {
    // 4-byte test input "ABCD" in base64url is "QUJDRA"
    const bytes = urlBase64ToUint8Array("QUJDRA");
    expect(Array.from(bytes)).toEqual([65, 66, 67, 68]);
  });

  it("uses ServiceWorkerRegistration.showNotification before constructor fallback (Android/iOS safe)", async () => {
    const showNotification = vi.fn().mockResolvedValue(undefined);
    const throwingConstructor = vi.fn(() => {
      throw new TypeError("Illegal constructor on Android Chrome");
    });
    Object.defineProperty(throwingConstructor, "permission", {
      value: "granted",
      configurable: true,
    });

    Object.defineProperty(window, "Notification", {
      value: throwingConstructor,
      configurable: true,
    });
    Object.defineProperty(navigator, "serviceWorker", {
      value: {
        getRegistration: vi.fn().mockResolvedValue({ showNotification }),
        ready: Promise.resolve({ showNotification }),
      },
      configurable: true,
    });

    const displayed = await showForegroundBrowserNotification({
      id: "notif-123",
      title: "Shortlisted",
      message: "You have been shortlisted.",
      href: "/my-applications",
    });

    expect(displayed).toBe(true);
    expect(showNotification).toHaveBeenCalledWith(
      "Shortlisted",
      expect.objectContaining({
        body: "You have been shortlisted.",
        tag: "notif-123",
        data: { url: "/my-applications" },
      })
    );
    expect(throwingConstructor).not.toHaveBeenCalled();
  });
});
