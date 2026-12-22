"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  confirmProfileResumeUploadAction,
  createProfileResumeUploadUrlAction,
  deleteMyAccountAction,
  exportMyDataAction,
  updateProfileAction,
} from "@/actions/profile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MAX_RESUME_BYTES } from "@/lib/security/resume";
import type { Database } from "@/lib/supabase/database.types";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

interface CandidateProfileFormProps {
  profile: ProfileRow;
  domains: Array<{ id: string; name: string }>;
  linkedGuestCount: number;
}

export function CandidateProfileForm({
  profile,
  domains,
  linkedGuestCount,
}: CandidateProfileFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [domainId, setDomainId] = useState(profile.domain_id ?? "");
  const [expectedSalary, setExpectedSalary] = useState(
    profile.expected_salary !== null ? String(profile.expected_salary) : ""
  );
  const [salaryCurrency, setSalaryCurrency] = useState<"INR" | "USD">(
    profile.salary_currency === "USD" ? "USD" : "INR"
  );
  const [salaryPeriod, setSalaryPeriod] = useState<"year" | "month">(
    profile.salary_period === "month" ? "month" : "year"
  );
  const [experienceYears, setExperienceYears] = useState(
    String(profile.experience_years ?? 0)
  );
  const [qualification, setQualification] = useState(
    profile.qualification ?? ""
  );

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [resumePath, setResumePath] = useState(profile.resume_path);
  const [resumeUpdatedAt, setResumeUpdatedAt] = useState(
    profile.resume_updated_at
  );
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeMessage, setResumeMessage] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage(null);
    setProfileError(null);

    try {
      const res = await updateProfileAction({
        fullName,
        phone,
        domainId: domainId || "",
        expectedSalary: expectedSalary === "" ? null : Number(expectedSalary),
        salaryCurrency,
        salaryPeriod,
        experienceYears: Number(experienceYears || 0),
        qualification,
      });

      if (!res.ok) {
        setProfileError(res.message ?? "Could not update profile.");
        return;
      }

      setProfileMessage(res.message ?? "Profile updated.");
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleResumeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setResumeError(null);
    setResumeMessage(null);

    if (file.size > MAX_RESUME_BYTES) {
      setResumeError("Resume file size must not exceed 5 MB.");
      return;
    }

    setUploadingResume(true);
    try {
      const uploadPrep = await createProfileResumeUploadUrlAction({
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileSize: file.size,
      });

      if (!uploadPrep.ok || !uploadPrep.signedUrl || !uploadPrep.path) {
        setResumeError(uploadPrep.message ?? "Unable to start upload.");
        return;
      }

      const uploadRes = await fetch(uploadPrep.signedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
        body: file,
      });

      if (!uploadRes.ok) {
        setResumeError(
          "Upload failed. Please check your connection and retry."
        );
        return;
      }

      const confirmRes = await confirmProfileResumeUploadAction(
        uploadPrep.path
      );
      if (!confirmRes.ok) {
        setResumeError(
          confirmRes.message ?? "Uploaded resume failed validation."
        );
        return;
      }

      setResumePath(confirmRes.resumePath ?? uploadPrep.path);
      setResumeUpdatedAt(new Date().toISOString());
      setResumeMessage("Resume uploaded and verified.");
      router.refresh();
    } finally {
      setUploadingResume(false);
    }
  }

  async function handleExportData() {
    setExporting(true);
    try {
      const res = await exportMyDataAction();
      if (!res.ok || !res.data) return;

      const blob = new Blob([JSON.stringify(res.data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "3j-infotech-candidate-data.json";
      anchor.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await deleteMyAccountAction(deleteText);
      if (!res.ok) {
        setDeleteError(res.message ?? "Could not delete account.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {linkedGuestCount > 0 && (
        <div
          role="status"
          className="border-primary/30 bg-secondary text-brand-navy flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm"
        >
          <CheckCircle2
            className="text-primary h-5 w-5 shrink-0"
            aria-hidden="true"
          />
          <span>
            We linked <strong>{linkedGuestCount}</strong> earlier guest{" "}
            {linkedGuestCount === 1 ? "application" : "applications"} matching
            your verified email to your account.
          </span>
        </div>
      )}

      {/* Profile Details */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Profile &amp; Autofill Preferences</CardTitle>
              <CardDescription>
                These details automatically prefill your job applications.
              </CardDescription>
            </div>
            <Badge variant="secondary" className="text-primary">
              Verified Email
            </Badge>
          </div>
        </CardHeader>

        <CardContent>
          {profileError && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-lg border px-3.5 py-2.5 text-sm"
            >
              {profileError}
            </div>
          )}
          {profileMessage && (
            <div
              role="status"
              className="border-primary/30 bg-secondary text-brand-navy mb-4 rounded-lg border px-3.5 py-2.5 text-sm"
            >
              {profileMessage}
            </div>
          )}

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-name"
                  className="text-muted-foreground mb-1.5 block text-xs font-semibold"
                >
                  Full name *
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-email"
                  className="text-muted-foreground mb-1.5 block text-xs font-semibold"
                >
                  Email address (verified)
                </label>
                <input
                  id="prof-email"
                  type="email"
                  disabled
                  value={profile.email}
                  className="border-input bg-muted text-muted-foreground h-11 w-full rounded-md border px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-phone"
                  className="text-muted-foreground mb-1.5 block text-xs font-semibold"
                >
                  Phone number *
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-domain"
                  className="text-muted-foreground mb-1.5 block text-xs font-semibold"
                >
                  Preferred domain
                </label>
                <select
                  id="prof-domain"
                  value={domainId}
                  onChange={(e) => setDomainId(e.target.value)}
                  className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                >
                  <option value="">Select domain</option>
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="prof-exp"
                  className="text-muted-foreground mb-1.5 block text-xs font-semibold"
                >
                  Experience (years) *
                </label>
                <input
                  id="prof-exp"
                  type="number"
                  min="0"
                  max="60"
                  step="0.5"
                  required
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-qual"
                  className="text-muted-foreground mb-1.5 block text-xs font-semibold"
                >
                  Highest qualification *
                </label>
                <input
                  id="prof-qual"
                  type="text"
                  required
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="e.g. B.Tech CSE, MCA"
                  className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                />
              </div>
            </div>

            <div className="max-w-md">
              <label
                htmlFor="prof-salary"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Expected salary (optional)
              </label>
              <div className="flex gap-2">
                <input
                  id="prof-salary"
                  type="number"
                  min="0"
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                  placeholder="1200000"
                  className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                />
                <select
                  aria-label="Salary currency"
                  value={salaryCurrency}
                  onChange={(e) =>
                    setSalaryCurrency(e.target.value as "INR" | "USD")
                  }
                  className="border-input bg-background h-11 rounded-md border px-2.5 text-sm"
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                </select>
                <select
                  aria-label="Salary period"
                  value={salaryPeriod}
                  onChange={(e) =>
                    setSalaryPeriod(e.target.value as "year" | "month")
                  }
                  className="border-input bg-background h-11 rounded-md border px-2.5 text-sm"
                >
                  <option value="year">/ year</option>
                  <option value="month">/ month</option>
                </select>
              </div>
            </div>

            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Saving...
                </>
              ) : (
                "Save Profile"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Private Resume Storage */}
      <Card>
        <CardHeader>
          <CardTitle>Stored Resume (Private Bucket)</CardTitle>
          <CardDescription>
            Accepted formats: PDF, DOC, DOCX (max 5 MB). Verified via
            server-side file inspection and never publicly accessible.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {resumeError && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-3.5 py-2.5 text-sm"
            >
              {resumeError}
            </div>
          )}
          {resumeMessage && (
            <div
              role="status"
              className="border-primary/30 bg-secondary text-brand-navy rounded-lg border px-3.5 py-2.5 text-sm"
            >
              {resumeMessage}
            </div>
          )}

          <div className="border-border bg-muted/30 flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-brand-navy text-sm font-semibold">
                {resumePath
                  ? "Resume stored securely"
                  : "No resume uploaded yet"}
              </p>
              <p className="text-muted-foreground text-xs">
                {resumeUpdatedAt
                  ? `Last updated ${new Date(resumeUpdatedAt).toLocaleDateString("en-IN")}`
                  : "Upload a resume to enable 30-second autofilled applications."}
              </p>
            </div>

            <label className="border-border bg-background hover:bg-accent inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium shadow-xs">
              {uploadingResume ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Uploading &amp; verifying...
                </>
              ) : (
                <>
                  <FileUp className="text-primary h-4 w-4" aria-hidden="true" />
                  {resumePath ? "Replace Resume" : "Upload Resume"}
                </>
              )}
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="sr-only"
                disabled={uploadingResume}
                onChange={handleResumeChange}
              />
            </label>
          </div>
        </CardContent>
      </Card>

      {/* DPDP Act 2023 Data Controls */}
      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="text-primary h-4 w-4" aria-hidden="true" />
            Privacy &amp; Data Rights (DPDP Act 2023)
          </CardTitle>
          <CardDescription>
            Download a copy of your stored data or permanently delete your
            account and resume files.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleExportData}
              disabled={exporting}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exporting ? "Preparing JSON..." : "Export My Data (JSON)"}
            </Button>

            <Button
              type="button"
              variant="destructive"
              onClick={() => setShowDeleteConfirm((prev) => !prev)}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete My Account
            </Button>
          </div>

          {showDeleteConfirm && (
            <form
              onSubmit={handleDeleteAccount}
              className="border-destructive/40 bg-destructive/5 space-y-3 rounded-xl border p-4"
            >
              <p className="text-destructive text-sm font-medium">
                This permanently deletes your profile, stored resume files, and
                login account. Type <code>DELETE</code> to confirm.
              </p>
              {deleteError && (
                <p className="text-destructive text-xs font-medium">
                  {deleteError}
                </p>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={deleteText}
                  onChange={(e) => setDeleteText(e.target.value)}
                  placeholder="Type DELETE"
                  aria-label="Type DELETE to confirm account deletion"
                  className="border-destructive/40 bg-background h-10 rounded-md border px-3 text-sm"
                />
                <Button type="submit" variant="destructive" disabled={deleting}>
                  {deleting ? "Deleting..." : "Confirm Permanent Deletion"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
