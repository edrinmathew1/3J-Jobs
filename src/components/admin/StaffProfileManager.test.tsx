import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StaffProfileManager } from "./StaffProfileManager";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/actions/crm-profile", () => ({
  updateStaffProfileAction: vi.fn(),
  changeStaffPasswordAction: vi.fn(),
  enrollStaffTotpAction: vi.fn(),
  verifyStaffTotpAction: vi.fn(),
  unenrollStaffTotpAction: vi.fn(),
}));

describe("StaffProfileManager", () => {
  it("locks removal on the last verified TOTP factor for admin/super_admin", () => {
    render(
      <StaffProfileManager
        email="edrincodes@gmail.com"
        initialFullName="Edrin Mathew"
        role="super_admin"
        aal="aal2"
        factors={[
          {
            id: "factor-1",
            friendlyName: "Primary Authenticator",
            status: "verified",
            createdAt: "2026-12-21T00:00:00.000Z",
          },
        ]}
      />
    );

    expect(screen.getByText("edrincodes@gmail.com")).toBeInTheDocument();
    expect(screen.getByText("2FA Verified (AAL2)")).toBeInTheDocument();
    const lockButton = screen.getByRole("button", {
      name: "Remove Primary Authenticator",
    });
    expect(lockButton).toBeDisabled();
    expect(lockButton).toHaveTextContent("Required");
  });

  it("allows recruiter to remove an enrolled authenticator factor", () => {
    render(
      <StaffProfileManager
        email="recruiter@3j.com"
        initialFullName={null}
        role="recruiter"
        aal="aal2"
        factors={[
          {
            id: "factor-2",
            friendlyName: "Phone App",
            status: "verified",
            createdAt: "2026-12-21T00:00:00.000Z",
          },
        ]}
      />
    );

    const removeButton = screen.getByRole("button", {
      name: "Remove Phone App",
    });
    expect(removeButton).not.toBeDisabled();
  });
});
