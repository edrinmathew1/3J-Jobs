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

    const forgotLink = screen.getByRole("link", { name: /forgot password\?/i });
    expect(forgotLink).toHaveClass("text-white");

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
    expect(
      screen.getByText("Step 1 of 2 — Basic Information")
    ).toBeInTheDocument();
  });

  it("validates Step 1 before advancing to Step 2 and preserves data on Back", () => {
    render(<GlassAuthFlipCard initialMode="signup" domains={domains} />);

    // Attempt to advance with empty required fields
    fireEvent.click(screen.getByRole("button", { name: /^next$/i }));
    expect(
      screen.getByText("Step 1 of 2 — Basic Information")
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();

    // Fill valid Step 1 details
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: "Ananya Krishnan" },
    });
    fireEvent.change(screen.getByLabelText(/phone number/i), {
      target: { value: "+91 98765 43210" },
    });
    fireEvent.change(screen.getByLabelText(/email address \*/i), {
      target: { value: "ananya@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password \(min 10/i), {
      target: { value: "StrongPass123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /^next$/i }));
    expect(
      screen.getByText("Step 2 of 2 — Professional Information")
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/primary domain/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/experience/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/highest qualification/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/expected salary/i)).toBeInTheDocument();

    // Go Back and confirm Step 1 data is preserved
    fireEvent.click(screen.getByRole("button", { name: /^back$/i }));
    expect(
      screen.getByText("Step 1 of 2 — Basic Information")
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toHaveValue("Ananya Krishnan");
    expect(screen.getByLabelText(/email address \*/i)).toHaveValue(
      "ananya@example.com"
    );
  });
});
