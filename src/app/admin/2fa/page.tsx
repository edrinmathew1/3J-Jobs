import { redirect } from "next/navigation";
import { TwoFactorForm } from "@/components/admin/TwoFactorForm";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminTwoFactorPage() {
  const staff = await requireActiveStaff({
    allowAal1ForMfaSetup: true,
    verifyFreshSession: true,
  });
  if (staff.aal === "aal2") {
    redirect("/admin");
  }

  const supabase = await createSupabaseServerClient();
  const { data: factorsData, error: factorsErr } =
    await supabase.auth.mfa.listFactors();

  if (factorsErr || !factorsData) {
    return (
      <TwoFactorForm
        factorId={null}
        qrSvg={null}
        totpSecret={null}
        initError="Could not load two-factor authentication status."
      />
    );
  }

  const verifiedTotp = factorsData.totp.find((f) => f.status === "verified");
  if (verifiedTotp) {
    return (
      <TwoFactorForm
        factorId={verifiedTotp.id}
        qrSvg={null}
        totpSecret={null}
        initError={null}
      />
    );
  }

  for (const stale of factorsData.all.filter((f) => f.status !== "verified")) {
    await supabase.auth.mfa.unenroll({ factorId: stale.id });
  }

  const suffix = globalThis.crypto.randomUUID().slice(0, 6);
  const { data: enrolled, error: enrollErr } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `3J CRM (${suffix})`,
  });

  if (enrollErr || !enrolled) {
    return (
      <TwoFactorForm
        factorId={null}
        qrSvg={null}
        totpSecret={null}
        initError={
          enrollErr?.message ?? "Unable to initialize TOTP authenticator setup."
        }
      />
    );
  }

  return (
    <TwoFactorForm
      factorId={enrolled.id}
      qrSvg={enrolled.totp.qr_code}
      totpSecret={enrolled.totp.secret}
      initError={null}
    />
  );
}
