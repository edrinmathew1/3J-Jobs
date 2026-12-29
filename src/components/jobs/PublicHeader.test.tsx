import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PublicHeader } from "./PublicHeader";

vi.mock("@/actions/auth", () => ({
  signOutAction: vi.fn(),
}));

describe("PublicHeader", () => {
  it("renders candidate navigation without exposing a Staff CRM button", () => {
    render(<PublicHeader />);
    expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Contact" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Open Jobs" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Staff CRM/i)).not.toBeInTheDocument();
  });

  it("toggles the mobile navigation drawer", () => {
    render(<PublicHeader />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    fireEvent.click(toggle);
    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" })
    ).toBeInTheDocument();
  });
});
