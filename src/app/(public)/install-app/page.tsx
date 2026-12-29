import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Smartphone } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { InstallButton } from "@/components/pwa/InstallButton";

export const metadata: Metadata = {
  title: "Installable PWA — Download the App",
  description:
    "Install 3J Infotech Careers on Android or iOS for instant access and offline job browsing.",
};

export default function InstallAppPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href="/"
        className="text-primary inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Home
      </Link>

      <div className="mt-6 grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Left side: instructions + Download App button */}
        <div className="space-y-6">
          <div className="bg-secondary text-primary inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold">
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            Installable Progressive Web App
          </div>

          <h1 className="text-brand-navy text-3xl font-extrabold tracking-tight sm:text-4xl">
            Take <span className="text-primary">3J Infotech Careers</span>{" "}
            Anywhere
          </h1>

          <p className="text-muted-foreground text-base leading-relaxed">
            Install our lightweight web app directly onto your phone&apos;s home
            screen—no Play Store or App Store download required. Browse open
            positions, autofill applications, and view cached roles even
            offline.
          </p>

          <div className="border-border bg-card space-y-4 rounded-2xl border p-5 shadow-xs">
            <h2 className="text-brand-navy text-sm font-bold tracking-wide uppercase">
              How to Install
            </h2>

            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="text-primary mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-foreground">
                    Android (Chrome / Edge):
                  </strong>{" "}
                  <span className="text-muted-foreground">
                    Tap <strong>Download App</strong> below and confirm the
                    browser install prompt.
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="text-primary mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-foreground">
                    iPhone / iPad (Safari):
                  </strong>{" "}
                  <span className="text-muted-foreground">
                    Tap <strong>Download App</strong> below, then follow{" "}
                    <strong>Share → Add to Home Screen → Add</strong>.
                  </span>
                </span>
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <InstallButton
              variant="mobile"
              buttonVariant="default"
              className="h-11 rounded-full px-6"
            />
            <Link
              href="/jobs"
              className="text-primary text-sm font-semibold hover:underline"
            >
              Browse Open Positions →
            </Link>
          </div>
        </div>

        {/* Right side: generic phone mockup with animated screen */}
        <div className="flex justify-center lg:justify-end">
          <div className="relative w-full max-w-[315px] rounded-[2.4rem] border-2 border-slate-900 bg-slate-900 p-1 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900">
            {/* Top speaker / camera notch */}
            <div
              aria-hidden="true"
              className="mx-auto my-1 h-2.5 w-16 rounded-full bg-slate-800 dark:bg-neutral-800"
            />

            {/* Phone Screen */}
            <div className="border-border bg-background flex min-h-[540px] flex-col overflow-hidden rounded-[2.1rem] border">
              {/* Mini app header */}
              <div className="border-border flex items-center justify-between border-b px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <BrandLogo className="h-6 w-6" />
                  <span className="text-brand-navy text-xs font-bold">
                    3J Careers
                  </span>
                </div>
                <span className="bg-primary text-primary-foreground rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  Open
                </span>
              </div>

              {/* Animated hero + job cards inside phone */}
              <div className="space-y-3 p-3.5">
                <div className="bg-secondary/70 rounded-xl p-3">
                  <span className="text-brand-navy text-xs font-bold">
                    Open Positions
                  </span>
                  <p className="text-muted-foreground mt-1 text-[10px]">
                    Instant autofill &amp; offline browsing
                  </p>
                </div>

                {/* Animated card 1 */}
                <div className="border-border bg-card rounded-xl border p-3 shadow-xs transition-transform duration-500 hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="bg-secondary text-primary rounded px-1.5 py-0.5 text-[9px] font-semibold">
                      Engineering
                    </span>
                    <span className="text-muted-foreground text-[9px]">
                      Hybrid
                    </span>
                  </div>
                  <p className="text-brand-navy mt-1.5 text-xs font-semibold">
                    Senior Next.js Developer
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-muted-foreground text-[10px]">
                      ₹18L – ₹26L / yr
                    </span>
                    <span className="bg-primary text-primary-foreground animate-pulse rounded-full px-2 py-0.5 text-[9px] font-semibold motion-reduce:animate-none">
                      Quick Apply
                    </span>
                  </div>
                </div>

                {/* Animated card 2 */}
                <div className="border-border bg-card rounded-xl border p-3 shadow-xs transition-transform duration-700 hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="bg-secondary text-primary rounded px-1.5 py-0.5 text-[9px] font-semibold">
                      Cloud &amp; DevOps
                    </span>
                    <span className="text-muted-foreground text-[9px]">
                      Remote
                    </span>
                  </div>
                  <p className="text-brand-navy mt-1.5 text-xs font-semibold">
                    Cloud Infrastructure Lead
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-muted-foreground text-[10px]">
                      ₹14L – ₹22L / yr
                    </span>
                    <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[9px] font-semibold">
                      Quick Apply
                    </span>
                  </div>
                </div>

                {/* Animated card 3 */}
                <div className="border-border bg-card rounded-xl border p-3 shadow-xs transition-transform duration-700 hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="bg-secondary text-primary rounded px-1.5 py-0.5 text-[9px] font-semibold">
                      Data &amp; AI
                    </span>
                    <span className="text-muted-foreground text-[9px]">
                      Bengaluru
                    </span>
                  </div>
                  <p className="text-brand-navy mt-1.5 text-xs font-semibold">
                    Data &amp; Analytics Engineer
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-muted-foreground text-[10px]">
                      ₹11L – ₹17L / yr
                    </span>
                    <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[9px] font-semibold">
                      Quick Apply
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom home indicator */}
            <div
              aria-hidden="true"
              className="mx-auto my-2 h-1 w-20 rounded-full bg-slate-700 dark:bg-neutral-700"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
