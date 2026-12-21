import type { Metadata } from "next";
import { GlassAuthFlipCard } from "@/components/forms/GlassAuthFlipCard";
import { getPublicEnv } from "@/lib/env";
import { getActiveDomainsWithCounts } from "@/lib/jobs/queries";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your 3J Infotech Solutions candidate account.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const nextRaw = Array.isArray(params.next) ? params.next[0] : params.next;
  const domains = await getActiveDomainsWithCounts();
  const env = getPublicEnv();

  return (
    <GlassAuthFlipCard
      initialMode="login"
      domains={domains.map((d) => ({ id: d.id, name: d.name }))}
      nextPath={nextRaw}
      turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
    />
  );
}
