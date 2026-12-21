"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { signInAction, signUpAction } from "@/actions/auth";
import { TurnstileWidget } from "@/components/forms/TurnstileWidget";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface AuthDomainOption {
  id: string;
  name: string;
}

interface GlassAuthFlipCardProps {
  initialMode: "login" | "signup";
  domains: AuthDomainOption[];
  nextPath?: string;
  turnstileSiteKey?: string;
  googleAuthEnabled?: boolean;
}

export function GlassAuthFlipCard({
  initialMode,
  domains,
  nextPath,
  turnstileSiteKey,
  googleAuthEnabled = true,
}: GlassAuthFlipCardProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const isFlipped = mode === "signup";

  // Sign-In state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [requiresLoginTurnstile, setRequiresLoginTurnstile] = useState(false);
  const [loginTurnstileToken, setLoginTurnstileToken] = useState("");

  // Sign-Up state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [domainId, setDomainId] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const [qualification, setQualification] = useState("");
  const [expectedSalary, setExpectedSalary] = useState("");
  const [salaryCurrency, setSalaryCurrency] = useState<"INR" | "USD">("INR");
  const [salaryPeriod, setSalaryPeriod] = useState<"year" | "month">("year");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [signupTurnstileToken, setSignupTurnstileToken] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);
  const [signupFieldErrors, setSignupFieldErrors] = useState<
    Record<string, string[]>
  >({});

  function switchMode(target: "login" | "signup") {
    setMode(target);
    setLoginError(null);
    setSignupError(null);
    if (typeof window !== "undefined") {
      const targetUrl =
        target === "signup"
          ? "/signup"
          : nextPath
            ? `/login?next=${encodeURIComponent(nextPath)}`
            : "/login";
      window.history.replaceState(null, "", targetUrl);
    }
  }

  async function handleGoogleLogin() {
    setLoginError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextPath || "/account"
      )}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error) {
        setLoginError("Google sign-in is unavailable right now.");
      }
    } catch {
      setLoginError("Google sign-in is not configured yet.");
    }
  }

  async function handleSignInSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    try {
      const res = await signInAction(
        {
          email: loginEmail,
          password: loginPassword,
          turnstileToken: loginTurnstileToken,
        },
        nextPath
      );

      if (!res.ok) {
        setLoginError(res.message ?? "Invalid email or password.");
        if (res.requiresTurnstile) {
          setRequiresLoginTurnstile(true);
        }
        return;
      }

      router.push(res.redirectTo ?? "/account");
      router.refresh();
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleSignUpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSignupLoading(true);
    setSignupError(null);
    setSignupFieldErrors({});

    try {
      const res = await signUpAction({
        fullName,
        phone,
        email: signupEmail,
        password: signupPassword,
        domainId: domainId || "",
        expectedSalary: expectedSalary === "" ? null : Number(expectedSalary),
        salaryCurrency,
        salaryPeriod,
        experienceYears: Number(experienceYears || 0),
        qualification,
        consentAccepted,
        turnstileToken: signupTurnstileToken,
      });

      if (!res.ok) {
        setSignupError(res.message ?? "Please check your details.");
        if (res.fieldErrors) {
          setSignupFieldErrors(res.fieldErrors);
        }
        return;
      }

      router.push(res.redirectTo ?? "/verify");
      router.refresh();
    } finally {
      setSignupLoading(false);
    }
  }

  return (
    <div className="w-full max-w-lg">
      {/* Top glass segmented mode switcher */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="mx-auto mb-5 grid w-full max-w-xs grid-cols-2 rounded-full border border-white/40 bg-white/20 p-1 backdrop-blur-md"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isFlipped}
          onClick={() => switchMode("login")}
          className={cn(
            "h-10 rounded-full text-sm font-semibold transition-all",
            !isFlipped
              ? "text-brand-navy bg-white shadow-sm"
              : "text-white hover:bg-white/15"
          )}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isFlipped}
          onClick={() => switchMode("signup")}
          className={cn(
            "h-10 rounded-full text-sm font-semibold transition-all",
            isFlipped
              ? "text-brand-navy bg-white shadow-sm"
              : "text-white hover:bg-white/15"
          )}
        >
          Sign Up
        </button>
      </div>

      {/* 3D Perspective Container */}
      <div className="[perspective:1400px]">
        <div
          data-testid="auth-flip-inner"
          data-flipped={isFlipped ? "true" : "false"}
          className={cn(
            "relative transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] motion-reduce:transition-none",
            isFlipped && "[transform:rotateY(180deg)]"
          )}
        >
          {/* FRONT FACE: SIGN IN */}
          <div
            aria-hidden={isFlipped}
            className={cn(
              "rounded-2xl border border-white/60 bg-white/85 p-6 shadow-2xl backdrop-blur-xl [backface-visibility:hidden] sm:p-8",
              isFlipped
                ? "pointer-events-none absolute inset-x-0 top-0"
                : "relative"
            )}
          >
            <div className="mb-6 text-center">
              <span className="bg-primary/10 text-primary mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="text-brand-navy text-2xl font-extrabold tracking-tight">
                Welcome Back
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Sign in to autofill applications and track your status.
              </p>
            </div>

            {loginError && (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
              >
                {loginError}
              </div>
            )}

            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 pr-3 pl-9 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-primary text-xs font-semibold hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showLoginPw ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 pr-11 pl-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showLoginPw ? "Hide password" : "Show password"}
                    onClick={() => setShowLoginPw((v) => !v)}
                    className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                  >
                    {showLoginPw ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {requiresLoginTurnstile && (
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  onToken={setLoginTurnstileToken}
                />
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={loginLoading}
              >
                {loginLoading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>

            {googleAuthEnabled && (
              <>
                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-xs font-medium text-slate-500">or</span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full bg-white/90"
                  onClick={handleGoogleLogin}
                >
                  Continue with Google
                </Button>
              </>
            )}

            <p className="mt-6 text-center text-sm text-slate-600">
              New to 3J Infotech?{" "}
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="text-primary font-semibold hover:underline"
              >
                Create an account
              </button>
            </p>
          </div>

          {/* BACK FACE: SIGN UP */}
          <div
            aria-hidden={!isFlipped}
            className={cn(
              "[transform:rotateY(180deg)] rounded-2xl border border-white/60 bg-white/85 p-6 shadow-2xl backdrop-blur-xl [backface-visibility:hidden] sm:p-8",
              !isFlipped
                ? "pointer-events-none absolute inset-x-0 top-0"
                : "relative"
            )}
          >
            <div className="mb-5 text-center">
              <span className="bg-primary/10 text-primary mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl">
                <UserPlus className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-brand-navy text-2xl font-extrabold tracking-tight">
                Create Candidate Account
              </h2>
              <p className="mt-1 flex items-center justify-center gap-1 text-xs text-slate-600">
                <Sparkles
                  className="text-primary h-3.5 w-3.5"
                  aria-hidden="true"
                />
                Save your details once to autofill future applications in 30
                seconds.
              </p>
            </div>

            {signupError && (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
              >
                {signupError}
              </div>
            )}

            <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-name"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Full name *
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ananya Krishnan"
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                  />
                  {signupFieldErrors.fullName?.[0] && (
                    <p className="text-destructive mt-1 text-xs">
                      {signupFieldErrors.fullName[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signup-phone"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Phone number *
                  </label>
                  <input
                    id="signup-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                  />
                  {signupFieldErrors.phone?.[0] && (
                    <p className="text-destructive mt-1 text-xs">
                      {signupFieldErrors.phone[0]}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Email address *
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                />
                {signupFieldErrors.email?.[0] && (
                  <p className="text-destructive mt-1 text-xs">
                    {signupFieldErrors.email[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Password (min 10 characters) *
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showSignupPw ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="At least 10 characters"
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 pr-11 pl-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showSignupPw ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowSignupPw((v) => !v)}
                    className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                  >
                    {showSignupPw ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {signupFieldErrors.password?.[0] && (
                  <p className="text-destructive mt-1 text-xs">
                    {signupFieldErrors.password[0]}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-domain"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Primary domain
                  </label>
                  <select
                    id="signup-domain"
                    value={domainId}
                    onChange={(e) => setDomainId(e.target.value)}
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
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
                    htmlFor="signup-exp"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Experience (years) *
                  </label>
                  <input
                    id="signup-exp"
                    type="number"
                    min="0"
                    max="60"
                    step="0.5"
                    required
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-qual"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Highest qualification *
                  </label>
                  <input
                    id="signup-qual"
                    type="text"
                    required
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. B.Tech CSE, MCA"
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                  />
                  {signupFieldErrors.qualification?.[0] && (
                    <p className="text-destructive mt-1 text-xs">
                      {signupFieldErrors.qualification[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signup-salary"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Expected salary (optional)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="signup-salary"
                      type="number"
                      min="0"
                      value={expectedSalary}
                      onChange={(e) => setExpectedSalary(e.target.value)}
                      placeholder="1200000"
                      className="focus-visible:ring-primary h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white/90 px-2.5 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                    />
                    <select
                      aria-label="Salary currency"
                      value={salaryCurrency}
                      onChange={(e) =>
                        setSalaryCurrency(e.target.value as "INR" | "USD")
                      }
                      className="h-11 rounded-lg border border-slate-200 bg-white/90 px-2 text-xs font-medium text-slate-800"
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
                      className="h-11 rounded-lg border border-slate-200 bg-white/90 px-2 text-xs font-medium text-slate-800"
                    >
                      <option value="year">/yr</option>
                      <option value="month">/mo</option>
                    </select>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-white/60 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="text-primary focus:ring-primary mt-0.5 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  I agree to 3J Infotech Solutions storing and processing my
                  profile and resume for recruitment under the{" "}
                  <Link
                    href="/privacy"
                    target="_blank"
                    className="text-primary font-semibold underline"
                  >
                    Privacy Policy (DPDP Act 2023)
                  </Link>
                  .
                </span>
              </label>

              <TurnstileWidget
                siteKey={turnstileSiteKey}
                onToken={setSignupTurnstileToken}
              />

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={signupLoading}
              >
                {signupLoading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Creating account...
                  </>
                ) : (
                  "Create Account"
                )}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="text-primary font-semibold hover:underline"
              >
                Sign in instead
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
