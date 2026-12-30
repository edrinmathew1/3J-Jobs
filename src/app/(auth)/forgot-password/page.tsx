"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";
import { forgotPasswordAction } from "@/actions/auth";
import { TurnstileWidget } from "@/components/forms/TurnstileWidget";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await forgotPasswordAction({ email, turnstileToken });
      if (!res.ok) {
        setError(res.message ?? "Unable to process request.");
        setTurnstileToken("");
        setTurnstileKey((k) => k + 1);
        return;
      }
      setMessage(
        res.message ??
          "If an account exists for that email, a password reset link has been sent."
      );
      setTurnstileToken("");
      setTurnstileKey((k) => k + 1);
    } catch {
      setError(
        "Unable to send reset request right now. Please check your connection and retry."
      );
      setTurnstileToken("");
      setTurnstileKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/60 bg-white/85 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
      <div className="mb-5 text-center">
        <span className="bg-primary/10 text-primary mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="text-brand-navy text-2xl font-bold">Reset Password</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your email and we&apos;ll send a recovery link.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-lg border px-3 py-2.5 text-sm"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="border-primary/30 bg-secondary text-brand-navy mb-4 rounded-lg border px-3 py-2.5 text-sm"
        >
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="forgot-email"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>

        <TurnstileWidget
          key={turnstileKey}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          onToken={setTurnstileToken}
        />

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sending...
            </>
          ) : (
            "Send Reset Link"
          )}
        </Button>
      </form>

      <div className="mt-5 text-center">
        <Link
          href="/login"
          className="text-primary inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
