"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { resendVerificationAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";

function VerifyContent() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const res = await resendVerificationAction(email);
      setStatus(res.message ?? "Verification email sent.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/60 bg-white/85 p-6 text-center shadow-2xl backdrop-blur-xl sm:p-8">
      <span className="bg-primary/10 text-primary mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl">
        <MailCheck className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="text-brand-navy text-2xl font-bold">Verify Your Email</h1>
      <p className="mt-2 text-sm text-slate-600">
        Please click the verification link sent to your inbox. Once verified,
        your profile autofill and any past guest applications submitted with the
        same email will unlock automatically.
      </p>

      {status && (
        <div
          role="status"
          className="border-primary/30 bg-secondary text-brand-navy mt-4 rounded-lg border px-3 py-2 text-xs font-medium"
        >
          {status}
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
