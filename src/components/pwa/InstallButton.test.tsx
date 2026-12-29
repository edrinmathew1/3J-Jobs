// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallButton } from "@/components/pwa/InstallButton";

describe("InstallButton", () => {
  const originalUserAgent = navigator.userAgent;

  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: "(display-mode: standalone)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, "userAgent", {
      value: originalUserAgent,
      configurable: true,
    });
  });

  it("hides when already running in standalone mode", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        media: "(display-mode: standalone)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    const { container } = render(<InstallButton variant="hero" />);
    expect(container.firstChild).toBeNull();
  });

  it("shows unsupported browser hint in hero variant when not Chromium or iOS", () => {
    Object.defineProperty(navigator, "userAgent", {
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/128.0",
      configurable: true,
    });

    render(<InstallButton variant="hero" />);
    expect(
      screen.getByText(/open in chrome \/ safari to install/i)
    ).toBeInTheDocument();
  });

  it("captures beforeinstallprompt and invokes prompt() + analytics on click", async () => {
    Object.defineProperty(navigator, "userAgent", {
      value: "Mozilla/5.0 (Linux; Android 14) Chrome/128.0",
      configurable: true,
    });
    const analyticsListener = vi.fn();
    window.addEventListener("3j:pwa-install", analyticsListener);

    render(<InstallButton variant="hero" />);

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const event = new Event("beforeinstallprompt") as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{
        outcome: "accepted" | "dismissed";
        platform: string;
      }>;
    };
    event.prompt = promptMock;
    event.userChoice = Promise.resolve({
      outcome: "accepted",
      platform: "web",
    });

    act(() => {
      window.dispatchEvent(event);
    });

    const btn = await screen.findByRole("button", { name: /download app/i });
    fireEvent.click(btn);

    const dialog = await screen.findByRole("dialog", {
      name: /install 3j jobs app/i,
    });
    expect(dialog).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /continue & install/i })
    );

    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
      expect(analyticsListener).toHaveBeenCalledTimes(1);
    });

    window.removeEventListener("3j:pwa-install", analyticsListener);
  });

  it("opens iOS install modal with Share -> Add to Home Screen -> Add steps", async () => {
    Object.defineProperty(navigator, "userAgent", {
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
      configurable: true,
    });

    render(<InstallButton variant="hero" />);

    const btn = await screen.findByRole("button", { name: /download app/i });
    fireEvent.click(btn);

    expect(
      await screen.findByRole("dialog", { name: /install 3j jobs/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/1\. tap share/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. add to home screen/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. tap add/i)).toBeInTheDocument();
  });
});
