import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CrmSidebar } from "./CrmSidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/jobs",
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));

vi.mock("@/actions/admin-auth", () => ({
  staffSignOutAction: vi.fn(),
}));

describe("CrmSidebar", () => {
  it("hides Staff and Audit Log links for recruiter role while keeping Profile", () => {
    render(<CrmSidebar staffEmail="recruiter@3j.com" role="recruiter" />);
    expect(
      screen.getAllByRole("link", { name: "Jobs" }).length
    ).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Profile" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Staff & Roles" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Audit Log" })
    ).not.toBeInTheDocument();
  });

  it("shows Staff, Audit Log, and Profile links for admin role and displays live counters", () => {
    render(
      <CrmSidebar
        staffEmail="admin@3j.com"
        staffFullName="Edrin Mathew"
        role="admin"
        newApplicantsCount={5}
        openJobsCount={3}
      />
    );
    expect(screen.getByText("Edrin Mathew")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Staff & Roles" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Audit Log" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Profile" })).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
