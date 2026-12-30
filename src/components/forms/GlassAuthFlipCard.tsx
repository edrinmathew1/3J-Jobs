"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { signInAction, signUpAction } from "@/actions/auth";
import { useAuth } from "@/components/auth/AuthProvider";
import { TurnstileWidget } from "@/components/forms/TurnstileWidget";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { signUpSchema } from "@/lib/validation/auth";

const signUpStep1Schema = signUpSchema.pick({
  fullName: true,
  phone: true,
  email: true,
  password: true,
});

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
  const { refreshAuth } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const isFlipped = mode === "signup";

  // Sign-In state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [requiresLoginTurnstile, setRequiresLoginTurnstile] = useState(false);
  const [loginTurnstileToken, setLoginTurnstileToken] = useState("");

  // Sign-Up state
  const [signupStep, setSignupStep] = useState<1 | 2>(1);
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
    setGoogleLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextPath || "/"
      )}`;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error) {
        setLoginError(
          error.message || "Google sign-in is unavailable right now."
        );
        setGoogleLoading(false);
        return;
      }
      if (data?.url) {
        window.location.assign(data.url);
      }
    } catch {
      setLoginError("Google sign-in is not configured yet.");
      setGoogleLoading(false);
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

      setLoginSuccess(true);
      await refreshAuth();
      router.push(res.redirectTo ?? "/");
      router.refresh();
    } catch {
      setLoginError(
        "Unable to sign in right now. Please verify connection and try again."
      );
    } finally {
      setLoginLoading(false);
    }
  }

  function handleSignupNext() {
    setSignupError(null);
    const parsed = signUpStep1Schema.safeParse({
      fullName,
      phone,
      email: signupEmail,
      password: signupPassword,
    });
    if (!parsed.success) {
      setSignupFieldErrors(parsed.error.flatten().fieldErrors);
      setSignupError("Please fix the highlighted fields before continuing.");
      return;
    }
    setSignupFieldErrors({});
    setSignupStep(2);
  }

  async function handleSignUpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (signupStep === 1) {
      handleSignupNext();
      return;
    }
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
          const hasStep1Error = Boolean(
            res.fieldErrors.fullName?.length ||
            res.fieldErrors.phone?.length ||
            res.fieldErrors.email?.length ||
            res.fieldErrors.password?.length
          );
          if (hasStep1Error) {
            setSignupStep(1);
          }
        }
        return;
      }

      router.push(res.redirectTo ?? "/verify");
      router.refresh();
    } catch {
      setSignupError(
        "Unable to create account right now. Please verify connection and try again."
      );
    } finally {
      setSignupLoading(false);
    }
  }

  const cardWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isFlipped && cardWrapperRef.current) {
      const timer = setTimeout(() => {
        cardWrapperRef.current?.scrollIntoView?.({
          behavior: "smooth",
          block: "center",
        });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isFlipped]);

  return (
    <div ref={cardWrapperRef} className="w-full max-w-lg">
      {/* Top glass segmented mode switcher */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="mx-auto mb-5 grid h-12 w-full max-w-xs grid-cols-2 items-stretch gap-1 rounded-full border border-white/40 bg-white/20 p-1 backdrop-blur-md"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isFlipped}
          onClick={() => switchMode("login")}
          className={cn(
            "flex h-full w-full items-center justify-center rounded-full text-sm leading-none font-semibold transition-all",
            !isFlipped
              ? "bg-white text-[#0f295c] dark:bg-[#1d4ed8] dark:text-white"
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
            "flex h-full w-full items-center justify-center rounded-full text-sm leading-none font-semibold transition-all",
            isFlipped
              ? "bg-white text-[#0f295c] dark:bg-[#1d4ed8] dark:text-white"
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
              "rounded-2xl border border-slate-300/80 bg-white/25 p-6 shadow-2xl backdrop-blur-md [backface-visibility:hidden] sm:p-8 dark:border-white/15 dark:bg-white/10",
              isFlipped
                ? "pointer-events-none absolute inset-x-0 top-0"
                : "relative"
            )}
          >
            <div className="mb-6 text-center">
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 text-white">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">
                Welcome Back
              </h1>
              <p className="mt-1 text-sm text-white">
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
                  className="mb-1.5 block text-xs font-semibold text-white"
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
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 pr-3 pl-9 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-white"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-white underline-offset-4 hover:underline"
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
                    className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 pr-11 pl-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                  />
                  <button
                    type="button"
                    aria-label={showLoginPw ? "Hide password" : "Show password"}
                    onClick={() => setShowLoginPw((v) => !v)}
                    className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-[#a3a3a3]"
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
                disabled={loginLoading || loginSuccess}
              >
                {loginSuccess ? (
                  <>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 shrink-0"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="verify-checkmark-circle"
                      />
                      <path
                        d="M7.5 12.5l3 3 6-6"
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="verify-checkmark-path"
                      />
                    </svg>
                    Sign in Successful
                  </>
                ) : loginLoading ? (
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
                  <span className="h-px flex-1 bg-white/25" />
                  <span className="text-xs font-medium text-white">or</span>
                  <span className="h-px flex-1 bg-white/25" />
                </div>

                <Button
                  type="button"
                  size="lg"
                  aria-label="Continue with Google"
                  disabled={googleLoading || loginLoading || loginSuccess}
                  className="w-full border border-slate-200 bg-white text-slate-900 hover:bg-white/90"
                  onClick={handleGoogleLogin}
                >
                  {googleLoading ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      Connecting to Google...
                    </>
                  ) : (
                    <>
                      Continue with{" "}
                      <span className="text-[1.15em] font-semibold tracking-tight">
                        <span className="text-[#4285F4]">G</span>
                        <span className="text-[#EA4335]">o</span>
                        <span className="text-[#FBBC05]">o</span>
                        <span className="text-[#4285F4]">g</span>
                        <span className="text-[#34A853]">l</span>
                        <span className="text-[#EA4335]">e</span>
                      </span>
                    </>
                  )}
                </Button>
              </>
            )}

            <p className="mt-6 text-center text-sm text-white">
              New to 3J Infotech?{" "}
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="font-semibold text-white underline decoration-white/70 hover:underline"
              >
                Create an account
              </button>
            </p>
          </div>

          {/* BACK FACE: SIGN UP */}
          <div
            aria-hidden={!isFlipped}
            className={cn(
              "[transform:rotateY(180deg)] rounded-2xl border border-slate-300/80 bg-white/25 p-6 shadow-2xl backdrop-blur-md [backface-visibility:hidden] sm:p-8 dark:border-white/15 dark:bg-white/10",
              !isFlipped
                ? "pointer-events-none absolute inset-x-0 top-0"
                : "relative"
            )}
          >
            <div className="mb-5 text-center">
              <span className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 text-white">
                <UserPlus className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-2xl font-extrabold tracking-tight text-white">
                Create Candidate Account
              </h2>
              <p className="mt-1 flex items-center justify-center gap-1 text-xs text-white">
                <Sparkles
                  className="h-3.5 w-3.5 text-white"
                  aria-hidden="true"
                />
                Save your details once to autofill future applications in 30
                seconds.
              </p>
            </div>

            {/* Step indicator */}
            <div className="mb-4" aria-label="Registration progress">
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-white">
                <span>
                  {signupStep === 1
                    ? "Step 1 of 2 — Basic Information"
                    : "Step 2 of 2 — Professional Information"}
                </span>
                <span className="text-white/75">{signupStep}/2</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-1.5 rounded-full bg-white transition-colors" />
                <div
                  className={cn(
                    "h-1.5 rounded-full transition-colors",
                    signupStep === 2 ? "bg-white" : "bg-white/25"
                  )}
                />
              </div>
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
              {signupStep === 1 ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="signup-name"
                        className="mb-1 block text-xs font-semibold text-white"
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
                        className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                      />
                      {signupFieldErrors.fullName?.[0] && (
                        <p className="mt-1 text-xs font-medium text-red-200">
                          {signupFieldErrors.fullName[0]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="signup-phone"
                        className="mb-1 block text-xs font-semibold text-white"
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
                        className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                      />
                      {signupFieldErrors.phone?.[0] && (
                        <p className="mt-1 text-xs font-medium text-red-200">
                          {signupFieldErrors.phone[0]}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-email"
                      className="mb-1 block text-xs font-semibold text-white"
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
                      className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                    />
                    {signupFieldErrors.email?.[0] && (
                      <p className="mt-1 text-xs font-medium text-red-200">
                        {signupFieldErrors.email[0]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="signup-password"
                      className="mb-1 block text-xs font-semibold text-white"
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
                        className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 pr-11 pl-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                      />
                      <button
                        type="button"
                        aria-label={
                          showSignupPw ? "Hide password" : "Show password"
                        }
                        onClick={() => setShowSignupPw((v) => !v)}
                        className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-[#a3a3a3]"
                      >
                        {showSignupPw ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {signupFieldErrors.password?.[0] && (
                      <p className="mt-1 text-xs font-medium text-red-200">
                        {signupFieldErrors.password[0]}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="lg"
                    className="w-full"
                    onClick={handleSignupNext}
                  >
                    Next
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="signup-domain"
                        className="mb-1 block text-xs font-semibold text-white"
                      >
                        Primary domain
                      </label>
                      <select
                        id="signup-domain"
                        value={domainId}
                        onChange={(e) => setDomainId(e.target.value)}
                        className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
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
                        className="mb-1 block text-xs font-semibold text-white"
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
                        className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="signup-qual"
                        className="mb-1 block text-xs font-semibold text-white"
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
                        className="focus-visible:ring-primary h-11 w-full rounded-lg border border-slate-200 bg-white/90 px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                      />
                      {signupFieldErrors.qualification?.[0] && (
                        <p className="mt-1 text-xs font-medium text-red-200">
                          {signupFieldErrors.qualification[0]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="signup-salary"
                        className="mb-1 block text-xs font-semibold text-white"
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
                          className="focus-visible:ring-primary h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white/90 px-2.5 text-sm text-slate-900 focus-visible:ring-2 focus-visible:outline-none dark:border-[#2e2e2e]"
                        />
                        <select
                          aria-label="Salary currency"
                          value={salaryCurrency}
                          onChange={(e) =>
                            setSalaryCurrency(e.target.value as "INR" | "USD")
                          }
                          className="h-11 rounded-lg border border-slate-200 bg-white/90 px-2 text-xs font-medium text-slate-800 dark:border-[#2e2e2e]"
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
                          className="h-11 rounded-lg border border-slate-200 bg-white/90 px-2 text-xs font-medium text-slate-800 dark:border-[#2e2e2e]"
                        >
                          <option value="year">/yr</option>
                          <option value="month">/mo</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white/60 p-3 text-xs text-slate-700 dark:border-[#2e2e2e]/80 dark:text-neutral-200">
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

                  <div className="flex gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        setSignupError(null);
                        setSignupStep(1);
                      }}
                      className="shrink-0"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back
                    </Button>
                    <Button
                      type="submit"
                      size="lg"
                      className="flex-1"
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
                  </div>
                </>
              )}
            </form>

            <p className="mt-5 text-center text-sm text-white">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-semibold text-white underline decoration-white/70 hover:underline"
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
