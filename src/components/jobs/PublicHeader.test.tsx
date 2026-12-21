import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PublicHeader } from "./PublicHeader";

describe("PublicHeader", () => {
  it("renders candidate navigation without exposing a Staff CRM button", () => {
    render(<PublicHeader />);
    expect(screen.getByRole("link", { name: "Open Jobs" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Contact" })).toBeInTheDocument();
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
