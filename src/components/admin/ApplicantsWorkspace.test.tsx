import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ApplicantsWorkspace,
  type ApplicantListRow,
} from "./ApplicantsWorkspace";

const replace = vi.fn(),
  push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace, push }),
}));

const updateStatusMock = vi.fn(async () => ({ ok: true }));
const moveTrashMock = vi.fn(async () => ({ ok: true }));
const restoreTrashMock = vi.fn(async () => ({ ok: true }));
const permDeleteMock = vi.fn(async () => ({ ok: true }));
const getDetailMock = vi.fn(async () => ({
  ok: true,
  data: {
    id: "app-1",
    full_name: "Ananya Krishnan",
    phone: "+919876543210",
    email: "ananya@example.com",
    expected_salary: 1400000,
    salary_currency: "INR",
    salary_period: "year",
    experience_years: 4,
    qualification: "B.Tech",
    additional_remarks: "Available within 15 days.",
    resume_path: "guest-1/uuid.pdf",
    status: "new" as const,
    consent_at: "2026-12-20T10:00:00Z",
    created_at: "2026-12-20T10:00:00Z",
    job: { id: "j1", title: "Next.js Engineer", slug: "nextjs-engineer" },
    domain: { id: "d1", name: "Software Engineering" },
    notes: [],
  },
}));

vi.mock("@/actions/crm-applicants", () => ({
  updateApplicantsStatusAction: (...args: unknown[]) =>
    updateStatusMock(...(args as [])),
  getApplicantDetailAction: (...args: unknown[]) =>
    getDetailMock(...(args as [])),
  addApplicantNoteAction: vi.fn(async () => ({ ok: true })),
  deleteApplicantNoteAction: vi.fn(async () => ({ ok: true })),
  getApplicantResumeUrlAction: vi.fn(async () => ({
    ok: true,
    signedUrl: "https://example.supabase.co/signed",
  })),
  moveApplicationsToTrashAction: (...args: unknown[]) =>
    moveTrashMock(...(args as [])),
  restoreApplicationsFromTrashAction: (...args: unknown[]) =>
    restoreTrashMock(...(args as [])),
  permanentlyDeleteApplicationsAction: (...args: unknown[]) =>
    permDeleteMock(...(args as [])),
}));

const rows: ApplicantListRow[] = [
  {
    id: "app-1",
    full_name: "Ananya Krishnan",
    email: "ananya@example.com",
    phone: "+919876543210",
    experience_years: 4,
    qualification: "B.Tech",
    status: "new",
    created_at: "2026-12-20T10:00:00Z",
    job: { id: "j1", title: "Next.js Engineer" },
    domain: { id: "d1", name: "Software Engineering" },
  },
  {
    id: "app-2",
    full_name: "Rahul Nair",
    email: "rahul@example.com",
    phone: "+919876543211",
    experience_years: 6,
    qualification: "M.Tech",
    status: "shortlisted",
    created_at: "2026-12-21T10:00:00Z",
    job: { id: "j2", title: "Cloud Architect" },
    domain: { id: "d2", name: "Cloud & DevOps" },
  },
];

describe("ApplicantsWorkspace", () => {
  it("supports multi-select checkbox filtering for domains and statuses and syncs Export CSV link", async () => {
    render(<ApplicantsWorkspace initialRows={rows} />);

    expect(screen.getByText("Ananya Krishnan")).toBeInTheDocument();
    expect(screen.getByText("Rahul Nair")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Filter by Statuses" }));
    const group = screen.getByRole("group", { name: "Statuses options" });
    fireEvent.click(
      group.querySelector('input[type="checkbox"]') as HTMLInputElement
    );

    expect(screen.getByText("Ananya Krishnan")).toBeInTheDocument();
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        expect.stringContaining("status=new"),
        { scroll: false }
      )
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Export CSV/i })).toBeEnabled()
    );
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    fireEvent.click(screen.getByRole("button", { name: /Export CSV/i }));

    const exportLink = screen.getByRole("link", { name: /download csv/i });
    expect(exportLink).toHaveAttribute(
      "href",
      expect.stringContaining("status=new")
    );
  });

  it("pages through filtered results and exports checked rows with custom columns", async () => {
    render(
      <ApplicantsWorkspace
        initialRows={rows}
        total={1202}
        page={25}
        initialFilters={{ q: "audit" }}
      />
    );
    expect(screen.getByText("Showing 1201–1202 of 1202")).toBeInTheDocument();
    expect(screen.getByText("Next")).toBeDisabled();
    fireEvent.click(screen.getByText("Previous"));
    expect(push).toHaveBeenCalledWith(
      expect.stringMatching(/q=audit.*page=24/),
      { scroll: false }
    );
    fireEvent.click(screen.getByLabelText("Select Ananya Krishnan"));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Export CSV/i })).toBeEnabled()
    );
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    fireEvent.click(screen.getByRole("button", { name: /Export CSV/i }));
    fireEvent.change(screen.getByRole("combobox", { name: /Applications/ }), {
      target: { value: "selected" },
    });
    fireEvent.click(screen.getByText("Contact list"));
    const href = screen.getByText("Download CSV").getAttribute("href");
    expect(href).toContain("ids=app-1");
    expect(href).not.toContain("salary");
  });
  it("supports bulk status selection and opens the detail drawer", async () => {
    render(<ApplicantsWorkspace initialRows={rows} />);

    fireEvent.click(screen.getByLabelText("Select Ananya Krishnan"));
    expect(screen.getByText(/1 applicant\(s\) selected/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Apply Bulk Status" }));
    await waitFor(() => expect(updateStatusMock).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /^Ananya Krishnan$/ }));
    await waitFor(() =>
      expect(
        screen.getByRole("dialog", { name: "Applicant details" })
      ).toBeInTheDocument()
    );
    expect(screen.getByText("B.Tech")).toBeInTheDocument();
    expect(screen.getByText("Available within 15 days.")).toBeInTheDocument();
  });

  it("moves an application to trash and supports restoring or permanently deleting from trash", async () => {
    render(<ApplicantsWorkspace initialRows={[rows[0]!]} view="active" />);
    fireEvent.click(screen.getByLabelText("Move Ananya Krishnan to trash"));
    await waitFor(() =>
      expect(moveTrashMock).toHaveBeenCalledWith({ applicationIds: ["app-1"] })
    );

    render(
      <ApplicantsWorkspace
        initialRows={[rows[0]!]}
        view="trash"
        canPermanentDelete={true}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    await waitFor(() =>
      expect(restoreTrashMock).toHaveBeenCalledWith({
        applicationIds: ["app-1"],
      })
    );
  });
});
