"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { resendVerificationAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type VerifyViewState = "checking" | "pending" | "verified" | "error";

function VerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const nextParam = searchParams.get("next");
  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/";

  const [viewState, setViewState] = useState<VerifyViewState>(() => {
    if (statusParam === "error") return "error";
    if (statusParam === "verified") return "checking";
    return "pending";
  });
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    let redirectTimer: ReturnType<typeof setTimeout> | undefined;

    async function checkVerificationStatus() {
      if (statusParam === "error") {
        setViewState("error");
        return;
      }

      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!error && user && user.email_confirmed_at) {
          setViewState("verified");
          router.refresh();
          redirectTimer = setTimeout(() => {
            router.replace(safeNext);
          }, 2400);
          return;
        }

        if (statusParam === "verified") {
          // Never show a false success state if no verified session exists.
          setViewState("error");
          return;
        }

        setViewState("pending");
      } catch {
        if (!active) return;
        setViewState(statusParam === "verified" ? "error" : "pending");
      }
    }

    void checkVerificationStatus();

    return () => {
      active = false;
      if (redirectTimer) {
        clearTimeout(redirectTimer);
      }
    };
  }, [router, safeNext, statusParam]);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await resendVerificationAction(email);
      setStatusMessage(res.message ?? "Verification email sent.");
    } finally {
      setLoading(false);
    }
  }

  if (viewState === "checking") {
    return (
      <div className="w-full max-w-md rounded-2xl border border-white/60 bg-white/85 p-6 text-center shadow-2xl backdrop-blur-xl sm:p-8">
        <Loader2
          className="text-primary mx-auto mb-3 h-10 w-10 animate-spin"
          aria-hidden="true"
        />
        <h1 className="text-brand-navy text-xl font-bold">
          Confirming Your Email...
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please wait a moment while we verify your account and sign you in.
        </p>
      </div>
    );
  }

  if (viewState === "verified") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-md rounded-2xl border border-white/60 bg-white/90 p-6 text-center shadow-2xl backdrop-blur-xl sm:p-8"
      >
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center">
          <svg
            viewBox="0 0 52 52"
            className="h-16 w-16"
            aria-hidden="true"
            fill="none"
          >
            <circle
              cx="26"
              cy="26"
              r="24"
              stroke="#1d4ed8"
              strokeWidth="3"
              fill="#eff6ff"
              className="verify-checkmark-circle"
            />
            <path
              d="M15 27l7 7 15-15"
              stroke="#1d4ed8"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="verify-checkmark-path"
            />
          </svg>
        </div>
        <h1 className="text-brand-navy text-2xl font-bold">
          Email Verified Successfully!
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Your account is ready and you are now signed in. Redirecting you to
          the homepage...
        </p>
        <div className="mt-6">
          <Link href={safeNext}>
            <Button className="w-full">Go to Homepage Now</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/60 bg-white/85 p-6 text-center shadow-2xl backdrop-blur-xl sm:p-8">
      {viewState === "error" ? (
        <>
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-brand-navy text-2xl font-bold">
            Verification Link Invalid or Expired
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This verification link could not be confirmed. It may have expired
            or already been used. Request a fresh link below to verify your
            account.
          </p>
        </>
      ) : (
        <>
          <span className="bg-primary/10 text-primary mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-brand-navy text-2xl font-bold">
            Verify Your Email
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Please click the verification link sent to your inbox. Once
            verified, your profile autofill and any past guest applications
            submitted with the same email will unlock automatically.
          </p>
        </>
      )}

      {statusMessage && (
        <div
          role="status"
          className="border-primary/30 bg-secondary text-brand-navy mt-4 rounded-lg border px-3 py-2 text-xs font-medium"
        >
          {statusMessage}
        </div>
      )}

      <form onSubmit={handleResend} className="mt-5 space-y-3 text-left">
        <label
          htmlFor="verify-email"
          className="block text-xs font-semibold text-slate-700"
        >
          Email address
        </label>
        <input
          id="verify-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
        />
        <Button
          type="submit"
          variant="outline"
          className="w-full"
          disabled={loading}
        >
          {loading ? "Sending..." : "Resend Verification Email"}
        </Button>
      </form>

      <div className="mt-5">
        <Link
          href="/login"
          className="text-primary text-sm font-semibold hover:underline"
        >
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="text-sm text-white">Loading...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
