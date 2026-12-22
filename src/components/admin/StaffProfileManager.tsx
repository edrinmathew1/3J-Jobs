"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Plus, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import {
  changeStaffPasswordAction,
  enrollStaffTotpAction,
  unenrollStaffTotpAction,
  updateStaffProfileAction,
  verifyStaffTotpAction,
} from "@/actions/crm-profile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StaffRole } from "@/lib/supabase/database.types";

export interface StaffFactorSummary {
  id: string;
  friendlyName: string | null;
  status: string;
  createdAt: string;
}

interface StaffProfileManagerProps {
  email: string;
  initialFullName: string | null;
  role: StaffRole;
  aal: "aal1" | "aal2";
  factors: StaffFactorSummary[];
}

export function StaffProfileManager({
  email,
  initialFullName,
  role,
  aal,
  factors,
}: StaffProfileManagerProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName ?? "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaErr, setMfaErr] = useState<string | null>(null);
  const [mfaMsg, setMfaMsg] = useState<string | null>(null);
  const [pendingFactor, setPendingFactor] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");

  const isMandatory2fa = role === "admin" || role === "super_admin";
  const verifiedCount = factors.filter((f) => f.status === "verified").length;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileBusy(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      const res = await updateStaffProfileAction({ fullName });
      if (!res.ok) {
        setProfileErr(res.message ?? "Could not update profile.");
        return;
      }
      setProfileMsg(res.message ?? "Profile saved.");
      router.refresh();
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordBusy(true);
    setPasswordMsg(null);
    setPasswordErr(null);
    try {
      const res = await changeStaffPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!res.ok) {
        setPasswordErr(res.message ?? "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg(res.message ?? "Password updated.");
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleStartTotpEnroll() {
    setMfaBusy(true);
    setMfaErr(null);
    setMfaMsg(null);
    try {
      const res = await enrollStaffTotpAction("3J Infotech Authenticator");
      if (!res.ok || !res.factorId || !res.qrCode || !res.secret) {
        setMfaErr(res.message ?? "Unable to enroll authenticator.");
        return;
      }
      setPendingFactor({
        factorId: res.factorId,
        qrCode: res.qrCode,
        secret: res.secret,
      });
      setTotpCode("");
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleVerifyTotp(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingFactor) return;
    setMfaBusy(true);
    setMfaErr(null);
    setMfaMsg(null);
    try {
      const res = await verifyStaffTotpAction({
        factorId: pendingFactor.factorId,
        code: totpCode,
      });
      if (!res.ok) {
        setMfaErr(res.message ?? "Invalid 6-digit code.");
        return;
      }
      setPendingFactor(null);
      setTotpCode("");
      setMfaMsg(res.message ?? "Authenticator added.");
      router.refresh();
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleRemoveFactor(factorId: string) {
    setMfaBusy(true);
    setMfaErr(null);
    setMfaMsg(null);
    try {
      const res = await unenrollStaffTotpAction(factorId);
      if (!res.ok) {
        setMfaErr(res.message ?? "Could not remove factor.");
        return;
      }
      setMfaMsg(res.message ?? "Factor removed.");
      router.refresh();
    } finally {
      setMfaBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Account Overview Strip */}
      <section className="border-border grid grid-cols-1 gap-6 border-y py-5 sm:grid-cols-3">
        <div>
          <p className="text-muted-foreground text-xs">Work Email</p>
          <p className="text-foreground mt-1 truncate text-sm font-bold">
            {email}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">Assigned Role</p>
          <div className="mt-1 flex items-center gap-2">
            <Badge variant="secondary" className="capitalize">
              {role.replace("_", " ")}
            </Badge>
          </div>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">Session Assurance</p>
          <div className="mt-1 flex items-center gap-2">
            <Badge variant={aal === "aal2" ? "default" : "outline"}>
              {aal === "aal2"
                ? "2FA Verified (AAL2)"
                : "Password Session (AAL1)"}
            </Badge>
          </div>
        </div>
      </section>

      {/* Profile Details + Password Grid */}
      <div className="border-border grid gap-8 border-b pb-8 lg:grid-cols-2">
        {/* Display Name */}
        <section
          aria-labelledby="profile-details-heading"
          className="space-y-4"
        >
          <div>
            <h2
              id="profile-details-heading"
              className="text-foreground flex items-center gap-2 text-base font-bold"
            >
              <UserCheck className="text-primary h-4 w-4" aria-hidden="true" />
              Profile Details
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Update the display name shown across your CRM sidebar and header.
            </p>
          </div>

          {profileErr && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-xs font-medium"
            >
              {profileErr}
            </div>
          )}
          {profileMsg && (
            <div
              role="status"
              className="border-primary/30 bg-secondary text-primary rounded-md border px-3 py-2 text-xs font-medium"
            >
              {profileMsg}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div>
              <label
                htmlFor="staff-full-name"
                className="text-muted-foreground mb-1.5 block text-xs font-medium"
              >
                Display Name
              </label>
              <input
                id="staff-full-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Edrin Mathew"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="staff-readonly-email"
                className="text-muted-foreground mb-1.5 block text-xs font-medium"
              >
                Work Email
              </label>
              <input
                id="staff-readonly-email"
                type="email"
                value={email}
                disabled
                className="border-input bg-muted/50 text-muted-foreground h-9 w-full rounded-md border px-3 text-sm"
              />
            </div>

            <Button type="submit" size="sm" disabled={profileBusy}>
              {profileBusy ? "Saving..." : "Save Profile"}
            </Button>
          </form>
        </section>

        {/* Change Password */}
        <section
          aria-labelledby="password-security-heading"
          className="space-y-4"
        >
          <div>
            <h2
              id="password-security-heading"
              className="text-foreground flex items-center gap-2 text-base font-bold"
            >
              <KeyRound className="text-primary h-4 w-4" aria-hidden="true" />
              Change Password
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Verify your current password before setting a new passphrase.
            </p>
          </div>

          {passwordErr && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-xs font-medium"
            >
              {passwordErr}
            </div>
          )}
          {passwordMsg && (
            <div
              role="status"
              className="border-primary/30 bg-secondary text-primary rounded-md border px-3 py-2 text-xs font-medium"
            >
              {passwordMsg}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label
                htmlFor="staff-current-password"
                className="text-muted-foreground mb-1.5 block text-xs font-medium"
              >
                Current Password
              </label>
              <input
                id="staff-current-password"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="staff-new-password"
                  className="text-muted-foreground mb-1.5 block text-xs font-medium"
                >
                  New Password
                </label>
                <input
                  id="staff-new-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="staff-confirm-password"
                  className="text-muted-foreground mb-1.5 block text-xs font-medium"
                >
                  Confirm New Password
                </label>
                <input
                  id="staff-confirm-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={passwordBusy}
            >
              {passwordBusy ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </section>
      </div>

      {/* Two-Factor Authentication Management */}
      <section aria-labelledby="totp-mfa-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="totp-mfa-heading"
              className="text-foreground flex items-center gap-2 text-base font-bold"
            >
              <ShieldCheck
                className="text-primary h-4 w-4"
                aria-hidden="true"
              />
              Two-Factor Authentication (TOTP)
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              {isMandatory2fa
                ? "TOTP 2FA is mandatory for Admin and Super Admin access."
                : "Add an authenticator app factor for stronger account security."}
            </p>
          </div>

          {!pendingFactor && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={mfaBusy}
              onClick={handleStartTotpEnroll}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Authenticator
            </Button>
          )}
        </div>

        {mfaErr && (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-xs font-medium"
          >
            {mfaErr}
          </div>
        )}
        {mfaMsg && (
          <div
            role="status"
            className="border-primary/30 bg-secondary text-primary rounded-md border px-3 py-2 text-xs font-medium"
          >
            {mfaMsg}
          </div>
        )}

        {pendingFactor && (
          <div className="border-border bg-muted/20 space-y-4 rounded-lg border p-4">
            <h3 className="text-foreground text-sm font-bold">
              Scan QR Code to Link New Authenticator
            </h3>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="border-border shrink-0 rounded-lg border bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendingFactor.qrCode}
                  alt="TOTP setup QR code"
                  className="h-36 w-36"
                />
              </div>
              <form onSubmit={handleVerifyTotp} className="flex-1 space-y-3">
                <p className="text-muted-foreground text-xs">
                  Manual secret:{" "}
                  <code className="text-foreground font-mono">
                    {pendingFactor.secret}
                  </code>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) =>
                      setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    aria-label="6-digit verification code"
                    className="border-input bg-background h-9 w-36 rounded-md border px-3 font-mono text-sm tracking-widest"
                  />
                  <Button type="submit" size="sm" disabled={mfaBusy}>
                    {mfaBusy ? "Verifying..." : "Verify & Activate"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setPendingFactor(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-border text-muted-foreground border-b text-xs">
              <tr>
                <th className="py-2.5 pr-4 font-bold">Authenticator Label</th>
                <th className="px-4 py-2.5 font-bold">Status</th>
                <th className="px-4 py-2.5 font-bold">Added</th>
                <th className="py-2.5 pl-4 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-border/70 divide-y">
              {factors.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="text-muted-foreground py-6 text-center text-xs"
                  >
                    No authenticator devices enrolled yet.
                  </td>
                </tr>
              ) : (
                factors.map((f) => {
                  const lockedLastRequired =
                    isMandatory2fa &&
                    f.status === "verified" &&
                    verifiedCount <= 1;
                  return (
                    <tr key={f.id}>
                      <td className="text-foreground py-3 pr-4 font-medium">
                        {f.friendlyName || "TOTP Authenticator"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            f.status === "verified" ? "secondary" : "outline"
                          }
                          className="capitalize"
                        >
                          {f.status}
                        </Badge>
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs">
                        {new Date(f.createdAt).toLocaleDateString("en-IN")}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={mfaBusy || lockedLastRequired}
                          title={
                            lockedLastRequired
                              ? "Mandatory for Admin roles"
                              : "Remove factor"
                          }
                          onClick={() => handleRemoveFactor(f.id)}
                          aria-label={`Remove ${f.friendlyName || "TOTP factor"}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {lockedLastRequired ? "Required" : "Remove"}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
