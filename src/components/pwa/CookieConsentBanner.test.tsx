// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CookieConsentBanner } from "@/components/pwa/CookieConsentBanner";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

describe("CookieConsentBanner", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockPathname = "/";
  });

  it("shows cookie and data collection prompt on public routes until accepted", () => {
    render(<CookieConsentBanner />);
    expect(
      screen.getByRole("region", { name: /cookie and data privacy notice/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /accept all/i }));
    expect(
      screen.queryByRole("region", { name: /cookie and data privacy notice/i })
    ).toBeNull();
    expect(window.localStorage.getItem("3j_cookie_consent_v1")).toBe(
      "accepted"
    );
  });

  it("hides inside /admin CRM routes", () => {
    mockPathname = "/admin/applicants";
    const { container } = render(<CookieConsentBanner />);
    expect(container.firstChild).toBeNull();
  });
});
