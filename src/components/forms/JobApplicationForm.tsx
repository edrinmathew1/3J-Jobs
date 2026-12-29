"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useForm } from "react-hook-form";
import {
  createApplicationUploadUrlAction,
  submitApplicationAction,
} from "@/actions/apply";
import { TurnstileWidget } from "@/components/forms/TurnstileWidget";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  MAX_RESUME_BYTES,
  getResumeExtension,
  isAllowedResumeMimeType,
} from "@/lib/security/resume";
import {
  applicationFormSchema,
  type ApplicationFormOutput,
  type ApplicationFormValues,
} from "@/lib/validation/application";

export interface InitialCandidateProfile {
  fullName: string;
  phone: string;
  email: string;
  domainId: string;
  expectedSalary: number | null;
  salaryCurrency: "INR" | "USD";
  salaryPeriod: "year" | "month";
  experienceYears: number;
  qualification: string;
  resumePath: string | null;
  resumeUpdatedAt: string | null;
}

interface JobApplicationFormProps {
  job: {
    id: string;
    title: string;
    slug: string;
    location: string;
    domainId: string | null;
    domainName: string | null;
  };
  domains: Array<{ id: string; name: string }>;
  turnstileSiteKey?: string;
  initialProfile?: InitialCandidateProfile | null;
}

interface UploadedResumeState {
  path: string;
  fileName: string;
  size: number;
}

interface StoredDraft {
  fullName?: string;
  phone?: string;
  email?: string;
  domainId?: string;
  expectedSalary?: string | number | null;
  salaryCurrency?: "INR" | "USD";
  salaryPeriod?: "year" | "month";
  experienceYears?: string | number;
  qualification?: string;
  additionalRemarks?: string | null;
  consentAccepted?: boolean;
  savedAt?: string;
}

function uploadFileWithProgress(
  signedUrl: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl, true);
    xhr.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream"
    );

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      resolve(xhr.status >= 200 && xhr.status < 300);
    };

    xhr.onerror = () => {
      reject(new Error("Network error during file upload."));
    };

    xhr.send(file);
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function JobApplicationForm({
  job,
  domains,
  turnstileSiteKey,
  initialProfile,
}: JobApplicationFormProps) {
  const draftStorageKey = `3j_apply_draft_${job.id}`;

  const defaultValues: ApplicationFormValues = {
    fullName: initialProfile?.fullName ?? "",
    phone: initialProfile?.phone ?? "",
    email: initialProfile?.email ?? "",
    domainId: initialProfile?.domainId || job.domainId || "",
    expectedSalary:
      initialProfile?.expectedSalary !== null &&
      initialProfile?.expectedSalary !== undefined
        ? initialProfile.expectedSalary
        : null,
    salaryCurrency: initialProfile?.salaryCurrency ?? "INR",
    salaryPeriod: initialProfile?.salaryPeriod ?? "year",
    experienceYears:
      initialProfile?.experienceYears !== undefined
        ? initialProfile.experienceYears
        : "",
    qualification: initialProfile?.qualification ?? "",
    additionalRemarks: "",
    consentAccepted: false,
  };

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ApplicationFormValues, unknown, ApplicationFormOutput>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues,
  });

  const hasStoredResume = Boolean(initialProfile?.resumePath);
  const [resumeMode, setResumeMode] = useState<"profile" | "upload">(
    hasStoredResume ? "profile" : "upload"
  );
  const [uploadedResume, setUploadedResume] =
    useState<UploadedResumeState | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [resumeError, setResumeError] = useState<string | null>(null);

  const [turnstileToken, setTurnstileToken] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [networkRetryAvailable, setNetworkRetryAvailable] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    applicationId: string;
    isVerifiedUser: boolean;
    emailSent: boolean;
  } | null>(null);

  const handleTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  // Restore saved local draft on mount (never stores file binaries).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredDraft;
      if (!parsed || typeof parsed !== "object") return;

      reset({
        fullName:
          typeof parsed.fullName === "string"
            ? parsed.fullName
            : defaultValues.fullName,
        phone:
          typeof parsed.phone === "string" ? parsed.phone : defaultValues.phone,
        email:
          typeof parsed.email === "string" ? parsed.email : defaultValues.email,
        domainId:
          typeof parsed.domainId === "string"
            ? parsed.domainId
            : defaultValues.domainId,
        expectedSalary:
          parsed.expectedSalary !== undefined
            ? parsed.expectedSalary
            : defaultValues.expectedSalary,
        salaryCurrency:
          parsed.salaryCurrency === "USD"
            ? "USD"
            : defaultValues.salaryCurrency,
        salaryPeriod:
          parsed.salaryPeriod === "month"
            ? "month"
            : defaultValues.salaryPeriod,
        experienceYears:
          parsed.experienceYears !== undefined
            ? parsed.experienceYears
            : defaultValues.experienceYears,
        qualification:
          typeof parsed.qualification === "string"
            ? parsed.qualification
            : defaultValues.qualification,
        additionalRemarks:
          typeof parsed.additionalRemarks === "string"
            ? parsed.additionalRemarks
            : "",
        consentAccepted: Boolean(parsed.consentAccepted),
      });
      setDraftRestored(true);
    } catch {
      // Ignore malformed localStorage entries.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStorageKey]);

  // Autosave draft fields as candidate types.
  useEffect(() => {
    if (submittedResult) return;

    const subscription = watch((values) => {
      try {
        const draft: StoredDraft = {
          fullName: values.fullName,
          phone: values.phone,
          email: values.email,
          domainId: values.domainId,
          expectedSalary:
            typeof values.expectedSalary === "string" ||
            typeof values.expectedSalary === "number"
              ? values.expectedSalary
              : null,
          salaryCurrency: values.salaryCurrency,
          salaryPeriod: values.salaryPeriod,
          experienceYears:
            typeof values.experienceYears === "string" ||
            typeof values.experienceYears === "number"
              ? values.experienceYears
              : "",
          qualification: values.qualification,
          additionalRemarks:
            typeof values.additionalRemarks === "string"
              ? values.additionalRemarks
              : "",
          consentAccepted: values.consentAccepted,
          savedAt: new Date().toISOString(),
        };
        window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
      } catch {
        // Ignore storage quota or private browsing errors.
      }
    });

    return () => subscription.unsubscribe();
  }, [watch, draftStorageKey, submittedResult]);

  function handleClearDraft() {
    try {
      window.localStorage.removeItem(draftStorageKey);
    } catch {
      // Ignore storage errors.
    }
    reset(defaultValues);
    setDraftRestored(false);
  }

  async function handleResumeFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setResumeError(null);

    const ext = getResumeExtension(file.name);
    if (!ext) {
      setResumeError("Resume must be a .pdf, .doc, or .docx file.");
      return;
    }

    if (file.size === 0 || file.size > MAX_RESUME_BYTES) {
      setResumeError("Resume size must be between 1 byte and 5 MB.");
      return;
    }

    if (file.type && !isAllowedResumeMimeType(file.type)) {
      setResumeError("Unsupported file format. Upload PDF, DOC, or DOCX.");
      return;
    }

    setUploadingResume(true);
    setUploadProgress(0);

    try {
      const uploadPrep = await createApplicationUploadUrlAction({
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileSize: file.size,
      });

      if (!uploadPrep.ok || !uploadPrep.signedUrl || !uploadPrep.path) {
        setResumeError(
          uploadPrep.message ?? "Unable to prepare resume upload."
        );
        return;
      }

      const uploaded = await uploadFileWithProgress(
        uploadPrep.signedUrl,
        file,
        setUploadProgress
      );

      if (!uploaded) {
        setResumeError(
          "Resume upload failed. Please check your connection and retry."
        );
        return;
      }

      setUploadedResume({
        path: uploadPrep.path,
        fileName: file.name,
        size: file.size,
      });
      setResumeMode("upload");
    } catch {
      setResumeError(
        "Network error during upload. Please check your connection and retry."
      );
    } finally {
      setUploadingResume(false);
    }
  }

  async function onSubmit(values: ApplicationFormOutput) {
    setSubmitError(null);
    setNetworkRetryAvailable(false);
    setResumeError(null);

    const resumePath =
      resumeMode === "profile"
        ? (initialProfile?.resumePath ?? "")
        : (uploadedResume?.path ?? "");

    if (!resumePath) {
      setResumeError(
        "Please upload your resume (PDF, DOC, or DOCX, max 5 MB)."
      );
      return;
    }

    try {
      const res = await submitApplicationAction({
        ...values,
        jobId: job.id,
        resumePath,
        resumeSource: resumeMode,
        turnstileToken: turnstileToken || undefined,
      });

      if (!res.ok) {
        if (res.fieldErrors) {
          for (const [field, messages] of Object.entries(res.fieldErrors)) {
            const firstMessage = messages?.[0];
            if (
              firstMessage &&
              (field === "fullName" ||
                field === "phone" ||
                field === "email" ||
                field === "domainId" ||
                field === "expectedSalary" ||
                field === "experienceYears" ||
                field === "qualification" ||
                field === "consentAccepted")
            ) {
              setError(field, { message: firstMessage });
            } else if (field === "resumePath" && firstMessage) {
              setResumeError(firstMessage);
            }
          }
        }
        setSubmitError(
          res.message ?? "Could not submit your application. Please try again."
        );
        return;
      }

      try {
        window.localStorage.removeItem(draftStorageKey);
      } catch {
        // Ignore storage errors.
      }

      setSubmittedResult({
        applicationId: res.applicationId ?? "",
        isVerifiedUser: Boolean(res.isVerifiedUser),
        emailSent: Boolean(res.emailSent),
      });
    } catch {
      setSubmitError(
        "Network error while submitting your application. Your draft is saved locally so you can retry safely."
      );
      setNetworkRetryAvailable(true);
    }
  }

  if (submittedResult) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="bg-secondary text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Application Submitted</CardTitle>
              <CardDescription>
                Thank you for applying for {job.title}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="bg-muted/50 border-border rounded-lg border p-4">
            <p className="text-foreground font-medium">
              We have received your application.
            </p>
            {submittedResult.applicationId && (
              <p className="text-muted-foreground mt-1 text-xs">
                Reference ID:{" "}
                <span className="font-mono font-medium">
                  {submittedResult.applicationId}
                </span>
              </p>
            )}
            <p className="text-muted-foreground mt-2">
              {submittedResult.emailSent
                ? "A confirmation email has been sent to your email address."
                : "Our recruitment team will review your application and reach out if your profile matches."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {submittedResult.isVerifiedUser ? (
              <Link href="/my-applications">
                <Button className="h-11">View My Applications</Button>
              </Link>
            ) : (
              <Link href="/signup">
                <Button className="h-11">Create Account to Track Status</Button>
              </Link>
            )}
            <Link href="/jobs">
              <Button variant="outline" className="h-11">
                Browse More Jobs
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Apply for {job.title}</CardTitle>
            <CardDescription className="mt-1">
              {job.location}
              {job.domainName ? ` • ${job.domainName}` : ""}
            </CardDescription>
          </div>
          {initialProfile && (
            <Badge variant="secondary" className="text-primary">
              Autofilled from your profile
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {draftRestored && (
          <div
            role="status"
            className="border-primary/30 bg-secondary text-brand-navy mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm"
          >
            <span>
              Restored your unsaved draft from this device. Your resume file
              must still be attached if not using a saved profile resume.
            </span>
            <button
              type="button"
              onClick={handleClearDraft}
              className="text-primary font-semibold underline underline-offset-2 hover:opacity-80"
            >
              Reset draft
            </button>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/10 text-destructive mb-5 rounded-lg border px-3.5 py-3 text-sm"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-2">
                <p>{submitError}</p>
                {networkRetryAvailable && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleSubmit(onSubmit)()}
                    disabled={isSubmitting || uploadingResume}
                    className="border-destructive/40 text-destructive hover:bg-destructive/10 h-9"
                  >
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Retry Submission
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="apply-fullName"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Full name *
              </label>
              <input
                id="apply-fullName"
                type="text"
                autoComplete="name"
                aria-invalid={Boolean(errors.fullName)}
                {...register("fullName")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                placeholder="Enter your full name"
              />
              {errors.fullName && (
                <p className="text-destructive mt-1 text-xs">
                  {errors.fullName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="apply-phone"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Phone number *
              </label>
              <input
                id="apply-phone"
                type="tel"
                autoComplete="tel"
                aria-invalid={Boolean(errors.phone)}
                {...register("phone")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                placeholder="+91 98765 43210"
              />
              {errors.phone && (
                <p className="text-destructive mt-1 text-xs">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="apply-email"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Email address *
              </label>
              <input
                id="apply-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                placeholder="you@example.com"
              />
              {errors.email && (
                <p className="text-destructive mt-1 text-xs">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="apply-domainId"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Domain *
              </label>
              <select
                id="apply-domainId"
                aria-invalid={Boolean(errors.domainId)}
                {...register("domainId")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              >
                <option value="">Select domain</option>
                {domains.map((domain) => (
                  <option key={domain.id} value={domain.id}>
                    {domain.name}
                  </option>
                ))}
              </select>
              {errors.domainId && (
                <p className="text-destructive mt-1 text-xs">
                  {errors.domainId.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="apply-experienceYears"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Years of experience *
              </label>
              <input
                id="apply-experienceYears"
                type="number"
                min={0}
                max={60}
                step="0.5"
                aria-invalid={Boolean(errors.experienceYears)}
                {...register("experienceYears")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                placeholder="e.g. 3"
              />
              {errors.experienceYears && (
                <p className="text-destructive mt-1 text-xs">
                  {errors.experienceYears.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="apply-qualification"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Highest qualification *
              </label>
              <input
                id="apply-qualification"
                type="text"
                aria-invalid={Boolean(errors.qualification)}
                {...register("qualification")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                placeholder="e.g. B.Tech Computer Science"
              />
              {errors.qualification && (
                <p className="text-destructive mt-1 text-xs">
                  {errors.qualification.message}
                </p>
              )}
            </div>
          </div>

          {/* Expected salary (optional) */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="apply-expectedSalary"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Expected salary (optional)
              </label>
              <input
                id="apply-expectedSalary"
                type="number"
                min={0}
                step="1000"
                aria-invalid={Boolean(errors.expectedSalary)}
                {...register("expectedSalary")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                placeholder="e.g. 800000"
              />
              {errors.expectedSalary && (
                <p className="text-destructive mt-1 text-xs">
                  {errors.expectedSalary.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="apply-salaryCurrency"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Currency
              </label>
              <select
                id="apply-salaryCurrency"
                {...register("salaryCurrency")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="apply-salaryPeriod"
                className="text-foreground mb-1.5 block text-xs font-semibold"
              >
                Period
              </label>
              <select
                id="apply-salaryPeriod"
                {...register("salaryPeriod")}
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              >
                <option value="year">Per Year</option>
                <option value="month">Per Month</option>
              </select>
            </div>
          </div>

          {/* Resume section */}
          <div className="border-border bg-muted/30 space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-foreground text-xs font-semibold">
                  Resume * (PDF, DOC, DOCX — max 5 MB)
                </p>
                <p className="text-muted-foreground text-xs">
                  Uploaded privately to our secure resume storage.
                </p>
              </div>

              {hasStoredResume && resumeMode === "upload" && (
                <button
                  type="button"
                  onClick={() => {
                    setResumeMode("profile");
                    setResumeError(null);
                  }}
                  className="text-primary text-xs font-semibold underline underline-offset-2"
                >
                  Use saved profile resume instead
                </button>
              )}
            </div>

            {hasStoredResume && resumeMode === "profile" ? (
              <div className="border-border bg-background flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
                <div className="flex items-center gap-2.5 text-sm">
                  <FileText
                    className="text-primary h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-foreground font-medium">
                      Using your saved profile resume
                    </p>
                    {initialProfile?.resumeUpdatedAt && (
                      <p className="text-muted-foreground text-xs">
                        Updated{" "}
                        {new Date(
                          initialProfile.resumeUpdatedAt
                        ).toLocaleDateString("en-IN")}
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10"
                  onClick={() => {
                    setResumeMode("upload");
                    setResumeError(null);
                  }}
                >
                  Upload a different resume
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <label
                  htmlFor="apply-resume-file"
                  className="border-input bg-background hover:bg-muted/50 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed px-4 py-3 text-sm font-medium transition-colors"
                >
                  {uploadingResume ? (
                    <>
                      <Loader2
                        className="text-primary h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Uploading resume... {uploadProgress}%</span>
                    </>
                  ) : (
                    <>
                      <FileUp
                        className="text-primary h-4 w-4"
                        aria-hidden="true"
                      />
                      <span>
                        {uploadedResume
                          ? `Replace file (${uploadedResume.fileName})`
                          : "Choose resume file (PDF, DOC, DOCX)"}
                      </span>
                    </>
                  )}
                  <input
                    id="apply-resume-file"
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleResumeFileChange}
                    disabled={uploadingResume || isSubmitting}
                    className="sr-only"
                  />
                </label>

                {uploadingResume && (
                  <div
                    role="progressbar"
                    aria-valuenow={uploadProgress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="bg-muted h-2 w-full overflow-hidden rounded-full"
                  >
                    <div
                      className="bg-primary h-full transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                )}

                {uploadedResume && !uploadingResume && (
                  <div className="border-primary/30 bg-secondary/60 flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs">
                    <span className="text-brand-navy truncate font-medium">
                      {uploadedResume.fileName} (
                      {formatFileSize(uploadedResume.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setUploadedResume(null)}
                      className="text-muted-foreground hover:text-foreground shrink-0 underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            )}

            {resumeError && (
              <p role="alert" className="text-destructive text-xs">
                {resumeError}
              </p>
            )}
          </div>

          {/* Additional Remarks (Optional) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="apply-additionalRemarks"
                className="text-foreground block text-xs font-semibold"
              >
                Additional Remarks (Optional)
              </label>
              <span className="text-muted-foreground text-xs">
                {typeof watch("additionalRemarks") === "string"
                  ? String(watch("additionalRemarks")).length
                  : 0}
                /1000
              </span>
            </div>
            <textarea
              id="apply-additionalRemarks"
              rows={3}
              maxLength={1000}
              aria-invalid={Boolean(errors.additionalRemarks)}
              {...register("additionalRemarks")}
              className="border-input bg-background w-full rounded-md border px-3 py-2.5 text-sm"
              placeholder="Share anything you'd like us to know or any questions about the role."
            />
            {errors.additionalRemarks && (
              <p className="text-destructive mt-1 text-xs">
                {errors.additionalRemarks.message}
              </p>
            )}
          </div>

          {/* DPDP Consent */}
          <div className="space-y-1.5">
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md py-1 text-sm">
              <input
                type="checkbox"
                aria-invalid={Boolean(errors.consentAccepted)}
                {...register("consentAccepted")}
                className="border-input text-primary mt-0.5 h-5 w-5 shrink-0 rounded"
              />
              <span className="text-muted-foreground leading-relaxed">
                I consent to 3J Infotech Solutions processing my personal data
                and resume for recruitment purposes in accordance with the{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary font-medium underline underline-offset-2"
                >
                  Privacy Policy
                </Link>
                . *
              </span>
            </label>
            {errors.consentAccepted && (
              <p className="text-destructive text-xs">
                {errors.consentAccepted.message}
              </p>
            )}
          </div>

          <TurnstileWidget
            siteKey={turnstileSiteKey}
            onToken={handleTurnstileToken}
          />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="submit"
              className="h-11 min-w-[180px]"
              disabled={isSubmitting || uploadingResume}
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Submitting Application...
                </>
              ) : (
                "Submit Application"
              )}
            </Button>
            <Link href={`/jobs/${job.slug}`}>
              <Button type="button" variant="outline" className="h-11">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
