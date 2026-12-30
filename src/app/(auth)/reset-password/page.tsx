"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { resetPasswordAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [exchanging, setExchanging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const errDesc = params.get("error_description");
    if (errDesc) {
      setError(errDesc);
      return;
    }
    if (code) {
      setExchanging(true);
      const supabase = createSupabaseBrowserClient();
      void supabase.auth
        .exchangeCodeForSession(code)
        .finally(() => setExchanging(false));
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await resetPasswordAction({ password, confirmPassword });
      if (!res.ok) {
        // If the reset link used a URL hash (#access_token=...), the session
        // only exists in the browser client—try updating via browser client.
        const supabase = createSupabaseBrowserClient();
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          const { error: browserErr } = await supabase.auth.updateUser({
            password,
          });
          if (!browserErr) {
            router.push("/account");
            router.refresh();
            return;
          }
          setError(browserErr.message || "Unable to update password.");
          return;
        }

        setError(res.message ?? "Unable to update password.");
        return;
      }
      router.push(res.redirectTo ?? "/account");
      router.refresh();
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
        <h1 className="text-brand-navy text-2xl font-bold">
          Choose a New Password
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Use at least 10 characters to keep your candidate profile secure.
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="new-password"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            New password (min 10 characters)
          </label>
          <input
            id="new-password"
            type="password"
            required
            minLength={10}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="confirm-password"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Confirm new password
          </label>
          <input
            id="confirm-password"
            type="password"
            required
            minLength={10}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>

        <Button
          type="submit"
          className="w-full"
          size="lg"
          disabled={loading || exchanging}
        >
          {exchanging ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Verifying reset link...
            </>
          ) : loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Updating...
            </>
          ) : (
            "Save New Password"
          )}
        </Button>
      </form>
    </div>
  );
}
