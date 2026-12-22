// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JobApplicationForm } from "@/components/forms/JobApplicationForm";

const mockCreateUploadUrl = vi.fn();
const mockSubmitApplication = vi.fn();

vi.mock("@/actions/apply", () => ({
  createApplicationUploadUrlAction: (...args: unknown[]) =>
    mockCreateUploadUrl(...args),
  submitApplicationAction: (...args: unknown[]) =>
    mockSubmitApplication(...args),
}));

const PRIMARY_DOMAIN_ID = "11111111-1111-4111-8111-111111111111";

const JOB = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "Frontend Developer",
  slug: "frontend-developer",
  location: "Kochi, Kerala",
  domainId: PRIMARY_DOMAIN_ID,
  domainName: "Software Engineering",
};

const DOMAINS = [
  { id: PRIMARY_DOMAIN_ID, name: "Software Engineering" },
  { id: "99999999-9999-4999-8999-999999999999", name: "Product Design" },
];

describe("JobApplicationForm", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("shows validation messages when submitted empty", async () => {
    render(<JobApplicationForm job={JOB} domains={DOMAINS} />);

    fireEvent.click(
      screen.getByRole("button", { name: /submit application/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/full name must be at least 2 characters/i)
      ).toBeInTheDocument();
      expect(
        screen.getByText(/you must agree to the privacy policy/i)
      ).toBeInTheDocument();
    });
  });

  it("autofills verified candidate profile and allows overriding stored resume", async () => {
    render(
      <JobApplicationForm
        job={JOB}
        domains={DOMAINS}
        initialProfile={{
          fullName: "Asha Menon",
          phone: "+919876543210",
          email: "asha@example.com",
          domainId: PRIMARY_DOMAIN_ID,
          expectedSalary: 900000,
          salaryCurrency: "INR",
          salaryPeriod: "year",
          experienceYears: 3,
          qualification: "M.Tech",
          resumePath: "user-1/resume.pdf",
          resumeUpdatedAt: "2026-12-01T00:00:00Z",
        }}
      />
    );

    expect(screen.getByDisplayValue("Asha Menon")).toBeInTheDocument();
    expect(
      screen.getByText(/using your saved profile resume/i)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /upload a different resume/i })
    );
    expect(screen.getByText(/choose resume file/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /use saved profile resume instead/i })
    );
    expect(
      screen.getByText(/using your saved profile resume/i)
    ).toBeInTheDocument();
  });

  it("restores saved localStorage draft, handles network retry, and clears draft on success", async () => {
    const draftKey = `3j_apply_draft_${JOB.id}`;
    window.localStorage.setItem(
      draftKey,
      JSON.stringify({
        fullName: "Rahul Dev",
        phone: "+91 98765 43210",
        email: "rahul@example.com",
        domainId: PRIMARY_DOMAIN_ID,
        expectedSalary: 750000,
        salaryCurrency: "INR",
        salaryPeriod: "year",
        experienceYears: 2,
        qualification: "B.Sc CS",
        consentAccepted: true,
      })
    );

    mockSubmitApplication
      .mockRejectedValueOnce(new Error("Network offline"))
      .mockResolvedValueOnce({
        ok: true,
        applicationId: "app-999",
        isVerifiedUser: true,
        emailSent: true,
      });

    render(
      <JobApplicationForm
        job={JOB}
        domains={DOMAINS}
        initialProfile={{
          fullName: "Ignored",
          phone: "+919000000000",
          email: "ignored@example.com",
          domainId: PRIMARY_DOMAIN_ID,
          expectedSalary: null,
          salaryCurrency: "INR",
          salaryPeriod: "year",
          experienceYears: 1,
          qualification: "B.Tech",
          resumePath: "user-1/resume.pdf",
          resumeUpdatedAt: null,
        }}
      />
    );

    expect(
      await screen.findByText(/restored your unsaved draft/i)
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Rahul Dev")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /submit application/i })
    );

    expect(
      await screen.findByRole("button", { name: /retry submission/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /retry submission/i }));

    expect(
      await screen.findByText(/application submitted/i)
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(draftKey)).toBeNull();
  });
});
