import type { Metadata } from "next";
import { GlassAuthFlipCard } from "@/components/forms/GlassAuthFlipCard";
import { getPublicEnv } from "@/lib/env";
import { getActiveDomainsWithCounts } from "@/lib/jobs/queries";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create a 3J Infotech Solutions candidate account for fast autofilled job applications.",
};

export default async function SignUpPage() {
  const domains = await getActiveDomainsWithCounts();
  const env = getPublicEnv();

  return (
    <GlassAuthFlipCard
      initialMode="signup"
      domains={domains.map((d) => ({ id: d.id, name: d.name }))}
      turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
    />
  );
}
