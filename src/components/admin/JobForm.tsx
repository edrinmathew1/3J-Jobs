"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { createJobAction, updateJobAction } from "@/actions/crm-jobs";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  Database,
  JobStatus,
  JobType,
  WorkMode,
} from "@/lib/supabase/database.types";
import { slugifyText } from "@/lib/validation/crm";

type JobRow = Database["public"]["Tables"]["jobs"]["Row"];

interface JobFormProps {
  domains: Array<{ id: string; name: string }>;
  initialJob?: JobRow;
}

export function JobForm({ domains, initialJob }: JobFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialJob);

  const [title, setTitle] = useState(initialJob?.title ?? "");
  const [slug, setSlug] = useState(initialJob?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialJob));
  const [domainId, setDomainId] = useState(
    initialJob?.domain_id ?? domains[0]?.id ?? ""
  );
  const [location, setLocation] = useState(
    initialJob?.location ?? "Bengaluru, India"
  );
  const [workMode, setWorkMode] = useState<WorkMode>(
    initialJob?.work_mode ?? "hybrid"
  );
  const [jobType, setJobType] = useState<JobType>(
    initialJob?.job_type ?? "full_time"
  );
  const [experienceMin, setExperienceMin] = useState(
    String(initialJob?.experience_min ?? 0)
  );
  const [experienceMax, setExperienceMax] = useState(
    initialJob?.experience_max !== null &&
      initialJob?.experience_max !== undefined
      ? String(initialJob.experience_max)
      : ""
  );
  const [salaryMin, setSalaryMin] = useState(
    initialJob?.salary_min !== null && initialJob?.salary_min !== undefined
      ? String(initialJob.salary_min)
      : ""
  );
  const [salaryMax, setSalaryMax] = useState(
    initialJob?.salary_max !== null && initialJob?.salary_max !== undefined
      ? String(initialJob.salary_max)
      : ""
  );
  const [salaryCurrency, setSalaryCurrency] = useState<"INR" | "USD">(
    initialJob?.salary_currency === "USD" ? "USD" : "INR"
  );
  const [salaryPeriod, setSalaryPeriod] = useState<"year" | "month" | "hour">(
    initialJob?.salary_period ?? "year"
  );
  const [showSalary, setShowSalary] = useState(
    initialJob?.show_salary ?? false
  );
  const [openings, setOpenings] = useState(String(initialJob?.openings ?? 1));
  const [closingDate, setClosingDate] = useState(
    initialJob?.closing_date ?? ""
  );
  const [status, setStatus] = useState<JobStatus>(
    initialJob?.status ?? "draft"
  );
  const [requirements, setRequirements] = useState(
    initialJob?.requirements ?? ""
  );
  const [jdHtml, setJdHtml] = useState(
    initialJob?.jd_html ??
      "<p>Describe the role, key responsibilities, and team impact at 3J Infotech Solutions.</p>"
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function handleTitleChange(val: string) {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugifyText(val));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    const payload = {
      title,
      slug,
      domainId,
      location,
      workMode,
      jobType,
      experienceMin: Number(experienceMin || 0),
      experienceMax: experienceMax === "" ? null : Number(experienceMax),
      salaryMin: salaryMin === "" ? null : Number(salaryMin),
      salaryMax: salaryMax === "" ? null : Number(salaryMax),
      salaryCurrency,
      salaryPeriod,
      showSalary,
      openings: Number(openings || 1),
      jdHtml,
      requirements,
      closingDate,
      status,
    };

    try {
      const res = initialJob
        ? await updateJobAction(initialJob.id, payload)
        : await createJobAction(payload);

      if (!res.ok) {
        setError(res.message ?? "Unable to save job.");
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }

      router.push("/admin/jobs");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-4 py-3 text-sm font-medium"
        >
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {isEditing ? "Edit Job Posting" : "Create Job Posting"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="job-title"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Job Title *
              </label>
              <input
                id="job-title"
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Senior Next.js Engineer"
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              />
              {fieldErrors.title?.[0] && (
                <p className="text-destructive mt-1 text-xs">
                  {fieldErrors.title[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-slug"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                URL Slug *
              </label>
              <input
                id="job-slug"
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="senior-nextjs-engineer"
                className="border-input bg-background h-11 w-full rounded-md border px-3 font-mono text-sm"
              />
              {fieldErrors.slug?.[0] && (
                <p className="text-destructive mt-1 text-xs">
                  {fieldErrors.slug[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-domain"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Domain *
              </label>
              <select
                id="job-domain"
                required
                value={domainId}
                onChange={(e) => setDomainId(e.target.value)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              >
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="job-location"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Location *
              </label>
              <input
                id="job-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="job-work-mode"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Work Mode *
              </label>
              <select
                id="job-work-mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              >
                <option value="onsite">On-site</option>
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="job-type"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Job Type *
              </label>
              <select
                id="job-type"
                value={jobType}
                onChange={(e) => setJobType(e.target.value as JobType)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              >
                <option value="full_time">Full-time</option>
                <option value="part_time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="job-exp-min"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Min Experience (yrs)
              </label>
              <input
                id="job-exp-min"
                type="number"
                min="0"
                max="60"
                step="0.5"
                value={experienceMin}
                onChange={(e) => setExperienceMin(e.target.value)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="job-exp-max"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Max Experience (yrs, optional)
              </label>
              <input
                id="job-exp-max"
                type="number"
                min="0"
                max="60"
                step="0.5"
                value={experienceMax}
                onChange={(e) => setExperienceMax(e.target.value)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="job-openings"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Openings *
              </label>
              <input
                id="job-openings"
                type="number"
                min="1"
                max="500"
                required
                value={openings}
                onChange={(e) => setOpenings(e.target.value)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="job-closing"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Closing Date (optional)
              </label>
              <input
                id="job-closing"
                type="date"
                value={closingDate}
                onChange={(e) => setClosingDate(e.target.value)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="job-status"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Publishing Status *
              </label>
              <select
                id="job-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as JobStatus)}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              >
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published (live on website)</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="border-border bg-muted/20 rounded-lg border p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">Compensation Range</span>
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={showSalary}
                  onChange={(e) => setShowSalary(e.target.checked)}
                  className="border-input h-4 w-4 rounded"
                />
                Show salary on public website
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="number"
                min="0"
                aria-label="Minimum salary"
                placeholder="Min salary"
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
                className="border-input bg-background h-10 rounded-md border px-3 text-sm"
              />
              <input
                type="number"
                min="0"
                aria-label="Maximum salary"
                placeholder="Max salary"
                value={salaryMax}
                onChange={(e) => setSalaryMax(e.target.value)}
                className="border-input bg-background h-10 rounded-md border px-3 text-sm"
              />
              <select
                aria-label="Salary currency"
                value={salaryCurrency}
                onChange={(e) =>
                  setSalaryCurrency(e.target.value as "INR" | "USD")
                }
                className="border-input bg-background h-10 rounded-md border px-3 text-sm"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </select>
              <select
                aria-label="Salary period"
                value={salaryPeriod}
                onChange={(e) =>
                  setSalaryPeriod(e.target.value as "year" | "month" | "hour")
                }
                className="border-input bg-background h-10 rounded-md border px-3 text-sm"
              >
                <option value="year">/ year</option>
                <option value="month">/ month</option>
                <option value="hour">/ hour</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="job-jd"
              className="text-muted-foreground mb-1.5 block text-xs font-semibold"
            >
              Job Description (Rich Text — sanitized on save) *
            </label>
            <RichTextEditor id="job-jd" value={jdHtml} onChange={setJdHtml} />
            {fieldErrors.jdHtml?.[0] && (
              <p className="text-destructive mt-1 text-xs">
                {fieldErrors.jdHtml[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="job-req"
              className="text-muted-foreground mb-1.5 block text-xs font-semibold"
            >
              Key Requirements Summary
            </label>
            <textarea
              id="job-req"
              rows={4}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="Next.js 15, TypeScript, PostgreSQL/Supabase..."
              className="border-input bg-background w-full rounded-md border p-3 text-sm"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {isEditing ? "Save Changes" : "Create Job"}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
