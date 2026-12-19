import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("HomePage", () => {
  it("renders the 3J Infotech Solutions hero and navigation CTAs", () => {
    render(<HomePage />);
    expect(
      screen.getByRole("heading", { name: /Build Your Career With/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Browse Open Positions/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Candidate Profile/i })
    ).toBeInTheDocument();
  });
});
