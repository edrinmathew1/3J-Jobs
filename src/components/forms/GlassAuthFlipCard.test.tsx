import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GlassAuthFlipCard } from "./GlassAuthFlipCard";

vi.mock("@/actions/auth", () => ({
  signInAction: vi.fn(async () => ({ ok: true, redirectTo: "/account" })),
  signUpAction: vi.fn(async () => ({ ok: true, redirectTo: "/verify" })),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("GlassAuthFlipCard", () => {
  const domains = [{ id: "d1", name: "Software Engineering" }];

  it("flips horizontally between Sign In and Sign Up modes", () => {
    render(<GlassAuthFlipCard initialMode="login" domains={domains} />);

    const flipContainer = screen.getByTestId("auth-flip-inner");
    expect(flipContainer).toHaveAttribute("data-flipped", "false");
    expect(
      screen.getByRole("button", { name: "Continue with Google" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Sign Up" }));
    expect(flipContainer).toHaveAttribute("data-flipped", "true");

    fireEvent.click(screen.getByRole("button", { name: /Sign in instead/i }));
    expect(flipContainer).toHaveAttribute("data-flipped", "false");
  });

  it("renders Sign Up face immediately when initialMode is signup", () => {
    render(<GlassAuthFlipCard initialMode="signup" domains={domains} />);
    expect(screen.getByTestId("auth-flip-inner")).toHaveAttribute(
      "data-flipped",
      "true"
    );
  });
});
