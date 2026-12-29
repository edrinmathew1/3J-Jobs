// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JobForm } from "@/components/admin/JobForm";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockCreateDomain = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

vi.mock("@/actions/crm-domains", () => ({
  createDomainAction: (...args: unknown[]) => mockCreateDomain(...args),
}));

vi.mock("@/actions/crm-jobs", () => ({
  createJobAction: vi.fn(),
  updateJobAction: vi.fn(),
}));

describe("JobForm inline domain creation", () => {
  beforeEach(() => {
    mockCreateDomain.mockReset();
  });

  it("allows adding a new domain directly via the + button and auto-selects it", async () => {
    mockCreateDomain.mockResolvedValueOnce({
      ok: true,
      message: "Domain created.",
      domain: { id: "dom-new", name: "Cybersecurity", slug: "cybersecurity" },
    });

    render(<JobForm domains={[{ id: "dom-1", name: "Engineering" }]} />);

    fireEvent.click(screen.getByRole("button", { name: /add new domain/i }));
    fireEvent.change(screen.getByLabelText("New domain name"), {
      target: { value: "Cybersecurity" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Domain" }));

    await waitFor(() => {
      expect(mockCreateDomain).toHaveBeenCalledWith({
        name: "Cybersecurity",
        slug: "cybersecurity",
        isActive: true,
      });
    });

    const select = screen.getByLabelText("Domain *") as HTMLSelectElement;
    await waitFor(() => {
      expect(select.value).toBe("dom-new");
    });
    expect(
      screen.getByRole("option", { name: "Cybersecurity" })
    ).toBeInTheDocument();
  });
});
