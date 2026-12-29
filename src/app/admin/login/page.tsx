"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Briefcase, Eye, EyeOff, Loader2, Shield } from "lucide-react";
import { staffSignInAction } from "@/actions/admin-auth";
import { TurnstileWidget } from "@/components/forms/TurnstileWidget";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function StaffLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const unauthorized = searchParams.get("error") === "unauthorized";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [requiresTurnstile, setRequiresTurnstile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    unauthorized
      ? "Access restricted to active invited 3J Infotech staff."
      : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    let navigating = false;

    try {
      const res = await staffSignInAction({
        email,
        password,
        turnstileToken,
      });

      if (!res.ok) {
        setError(res.message ?? "Invalid credentials.");
        if (res.requiresTurnstile) {
          setRequiresTurnstile(true);
        }
        return;
      }

      navigating = true;
      router.replace(res.redirectTo ?? "/admin");
    } catch {
      setError(
        "Unable to sign in right now. Please check connection and server configuration."
      );
    } finally {
      if (!navigating) {
        setLoading(false);
      }
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#eff6ff] via-white to-[#dbeafe] px-4 py-12">
      <Card className="border-border w-full max-w-md bg-white/95 shadow-sm">
        <CardHeader className="text-center">
          <div className="bg-primary text-primary-foreground mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl">
            <Briefcase className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl font-bold">
            3J Infotech Talent CRM
          </CardTitle>
          <p className="text-muted-foreground mt-1 flex items-center justify-center gap-1.5 text-xs">
            <Shield className="text-primary h-3.5 w-3.5" aria-hidden="true" />
            Invite-only staff portal • 2FA enforced for admins
          </p>
        </CardHeader>

        <CardContent>
          {error && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="staff-email"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Staff Email
              </label>
              <input
                id="staff-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@3jinfotechsolutions.com"
                className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="text-muted-foreground mb-1.5 block text-xs font-semibold"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="staff-password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="border-input bg-background h-11 w-full rounded-md border pr-10 pl-3 text-sm"
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  onClick={() => setShowPw((v) => !v)}
                  className="text-muted-foreground hover:bg-muted absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded"
                >
                  {showPw ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {requiresTurnstile && (
              <TurnstileWidget
                siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                onToken={setTurnstileToken}
              />
            )}

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Signing in...
                </>
              ) : (
                "Sign In to CRM"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09111f]" />}>
      <StaffLoginForm />
    </Suspense>
  );
}
