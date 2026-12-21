"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import {
  recordTwoFactorVerifiedAction,
  staffSignOutAction,
} from "@/actions/admin-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function AdminTwoFactorPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMfaState() {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/admin/login");
          return;
        }

        const { data: factorsData, error: factorsErr } =
          await supabase.auth.mfa.listFactors();

        if (factorsErr) {
          if (active) setError("Could not load 2FA status.");
          return;
        }

        const verifiedTotp = factorsData.totp.find(
          (f) => f.status === "verified"
        );
        if (verifiedTotp) {
          if (active) setFactorId(verifiedTotp.id);
          return;
        }

        // Remove stale unverified factors before enrolling a fresh TOTP factor
        for (const unverified of factorsData.all.filter(
          (f) => f.status !== "verified"
        )) {
          await supabase.auth.mfa.unenroll({ factorId: unverified.id });
        }

        const { data: enrolled, error: enrollErr } =
          await supabase.auth.mfa.enroll({
            factorType: "totp",
            friendlyName: "3J Infotech CRM Authenticator",
          });

        if (enrollErr || !enrolled) {
          if (active) {
            setError("Unable to initialize TOTP authenticator setup.");
          }
          return;
        }

        if (active) {
          setFactorId(enrolled.id);
          setQrSvg(enrolled.totp.qr_code);
          setTotpSecret(enrolled.totp.secret);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMfaState();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;

    setVerifying(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: code.trim(),
      });

      if (verifyErr) {
        setError("Invalid 6-digit code. Please check your authenticator app.");
        return;
      }

      await recordTwoFactorVerifiedAction();
      router.push("/admin");
      router.refresh();
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#09111f] via-[#0f295c] to-[#1d4ed8] px-4 py-12">
      <Card className="border-border/70 bg-card/95 w-full max-w-md shadow-2xl">
        <CardHeader className="text-center">
          <div className="bg-primary/15 text-primary mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl font-bold">
            Two-Factor Verification (TOTP)
          </CardTitle>
          <p className="text-muted-foreground mt-1 text-xs">
            {qrSvg
              ? "Scan this QR code in Google Authenticator, Authy, or 1Password, then enter the 6-digit code."
              : "Enter the 6-digit code from your authenticator app to access the CRM."}
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="text-primary h-6 w-6 animate-spin" />
            </div>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-3 py-2 text-sm"
                >
                  {error}
                </div>
              )}

              {qrSvg && (
                <div className="border-border space-y-2 rounded-xl border bg-white p-4 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrSvg}
                    alt="TOTP Authenticator QR Code"
                    className="mx-auto h-44 w-44"
                  />
                  {totpSecret && (
                    <p className="font-mono text-xs break-all text-slate-600">
                      Secret: {totpSecret}
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={handleVerify} className="space-y-4">
                <div>
                  <label
                    htmlFor="totp-code"
                    className="text-muted-foreground mb-1.5 block text-xs font-semibold"
                  >
                    6-Digit Authenticator Code
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="totp-code"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) =>
                        setCode(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="123456"
                      className="border-input bg-background h-11 w-full rounded-md border pr-3 pl-9 text-center font-mono text-lg tracking-widest"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={verifying || code.length !== 6}
                >
                  {verifying ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      Verifying...
                    </>
                  ) : (
                    "Verify & Enter CRM"
                  )}
                </Button>
              </form>

              <form action={staffSignOutAction} className="pt-1 text-center">
                <button
                  type="submit"
                  className="text-muted-foreground hover:text-primary text-xs font-medium hover:underline"
                >
                  Sign out and switch account
                </button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
