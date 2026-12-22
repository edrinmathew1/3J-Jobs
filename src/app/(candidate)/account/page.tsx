import type { Metadata } from "next";
import { CandidateProfileForm } from "@/components/forms/CandidateProfileForm";
import {
  ensureCandidateProfile,
  linkGuestApplicationsForVerifiedUser,
  requireVerifiedCandidate,
} from "@/lib/auth/session";
import { getActiveDomainsWithCounts } from "@/lib/jobs/queries";

export const metadata: Metadata = {
  title: "Candidate Account",
  description:
    "Manage your 3J Infotech Solutions candidate profile, resume, and privacy controls.",
};

export const dynamic = "force-dynamic";

export default async function CandidateAccountPage() {
  const { supabase, user } = await requireVerifiedCandidate("/account", {
    ensureProfileAndLink: false,
  });

  const [{ data: initialProfile }, domains] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, phone, email, domain_id, expected_salary, salary_currency, salary_period, experience_years, qualification, resume_path, resume_updated_at, consent_at, created_at, updated_at"
      )
      .eq("id", user.id)
      .maybeSingle(),
    getActiveDomainsWithCounts(),
  ]);

  let profile = initialProfile;
  let linkedGuestCount = 0;

  if (!profile) {
    await ensureCandidateProfile(user);
    const [{ data: createdProfile }, linked] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, phone, email, domain_id, expected_salary, salary_currency, salary_period, experience_years, qualification, resume_path, resume_updated_at, consent_at, created_at, updated_at"
        )
        .eq("id", user.id)
        .single(),
      user.email
        ? linkGuestApplicationsForVerifiedUser(user.id, user.email)
        : Promise.resolve(0),
    ]);
    profile = createdProfile;
    linkedGuestCount = linked;
  }

  if (!profile) {
    throw new Error("Unable to load candidate profile.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-brand-navy text-2xl font-bold tracking-tight">
          Candidate Account
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Keep your details and resume up to date for instant application
          autofill.
        </p>
      </div>

      <CandidateProfileForm
        profile={profile}
        domains={domains.map((d) => ({ id: d.id, name: d.name }))}
        linkedGuestCount={linkedGuestCount}
      />
    </div>
  );
}
