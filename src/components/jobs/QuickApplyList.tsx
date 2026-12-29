"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { quickApplyAction } from "@/actions/apply";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface QuickApplyJobItem {
  id: string;
  title: string;
  slug: string;
  domainName: string | null;
  salaryLabel: string | null;
}

interface QuickApplyListProps {
  jobs: QuickApplyJobItem[];
  initialAppliedJobIds: string[];
  isSignedIn: boolean;
  hasCompleteProfile: boolean;
}

export function QuickApplyList({
  jobs,
  initialAppliedJobIds,
  isSignedIn,
  hasCompleteProfile,
}: QuickApplyListProps) {
  const [appliedIds, setAppliedIds] = useState<Set<string>>(
    () => new Set(initialAppliedJobIds)
  );
  const [confirmJob, setConfirmJob] = useState<QuickApplyJobItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
    requiresAuth?: boolean;
    incompleteProfile?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!confirmJob) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        setConfirmJob(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmJob, submitting]);

  async function handleConfirmQuickApply() {
    if (!confirmJob) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await quickApplyAction({ jobId: confirmJob.id });

      if (!res.ok) {
        if (res.duplicate) {
          setAppliedIds((prev) => new Set(prev).add(confirmJob.id));
        }
        setFeedback({
          type: "error",
          message: res.message ?? "Could not complete Quick Apply.",
          requiresAuth: res.requiresAuth,
          incompleteProfile: res.incompleteProfile,
        });
        setConfirmJob(null);
        return;
      }

      setAppliedIds((prev) => new Set(prev).add(confirmJob.id));
      setFeedback({
        type: "success",
        message: `Successfully applied to ${confirmJob.title} using your saved profile.`,
      });
      setConfirmJob(null);
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while applying. Please try again.",
      });
      setConfirmJob(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {!isSignedIn && (
        <div className="border-primary/30 bg-secondary text-brand-navy flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
          <span>
            Sign in with your verified candidate account to use one-click Quick
            Apply.
          </span>
          <Link href="/login?next=/quick-apply">
            <Button size="sm">Sign In</Button>
          </Link>
        </div>
      )}

      {isSignedIn && !hasCompleteProfile && (
        <div className="border-primary/30 bg-secondary text-brand-navy flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
          <span>
            Complete your profile details and upload a resume to enable Quick
            Apply.
          </span>
          <Link href="/account">
            <Button size="sm">Complete Profile</Button>
          </Link>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={
            feedback.type === "success"
              ? "border-primary/30 bg-secondary text-brand-navy flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
              : "border-destructive/30 bg-destructive/10 text-destructive flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
          }
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="text-primary h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          {feedback.requiresAuth && (
            <Link href="/login?next=/quick-apply">
              <Button size="sm" variant="outline">
                Sign In
              </Button>
            </Link>
          )}
          {feedback.incompleteProfile && (
            <Link href="/account">
              <Button size="sm" variant="outline">
                Go to Profile
              </Button>
            </Link>
          )}
        </div>
      )}

      {jobs.length === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            No open positions are available right now.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const isApplied = appliedIds.has(job.id);

            return (
              <div
                key={job.id}
                className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/jobs/${job.slug}`}
                      className="text-brand-navy hover:text-primary text-base font-semibold hover:underline"
                    >
                      {job.title}
                    </Link>
                    {job.domainName && (
                      <Badge variant="secondary" className="text-primary">
                        {job.domainName}
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {job.salaryLabel ?? "Salary not disclosed"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isApplied ? (
                    <Badge variant="outline" className="h-9 px-3 text-xs">
                      <CheckCircle2
                        className="text-primary mr-1.5 h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      Applied
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setConfirmJob(job)}
                      className="w-full rounded-full sm:w-auto sm:px-5"
                    >
                      Quick Apply
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setConfirmJob(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-apply-title"
            className="border-border bg-card text-card-foreground w-full max-w-md rounded-2xl border p-6 shadow-xl"
          >
            <h2
              id="quick-apply-title"
              className="text-brand-navy text-lg font-bold"
            >
              Confirm Quick Apply
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
              This action will automatically apply for{" "}
              <strong className="text-foreground">{confirmJob.title}</strong> by
              feeding your details that have been saved on your profile. Are you
              sure you want to proceed?
            </p>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setConfirmJob(null)}
              >
                Deny
              </Button>
              <Button
                type="button"
                disabled={submitting}
                onClick={handleConfirmQuickApply}
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Applying...
                  </>
                ) : (
                  "Confirm"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
