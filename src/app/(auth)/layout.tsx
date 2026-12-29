import Link from "next/link";
import { Home } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { PageTransition } from "@/components/ui/PageTransition";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      {/* Fixed background so only the card scrolls and glassmorphism shows through */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-[#0a1d44] via-[#1d4ed8] to-[#60a5fa] dark:from-[#020617] dark:via-[#0b1f4d] dark:to-[#1d4ed8]"
      >
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-white/15 blur-3xl dark:bg-blue-500/15" />
        <div className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-sky-200/25 blur-3xl dark:bg-blue-400/10" />
      </div>

      {/* Top-right controls: Home icon + Theme toggle */}
      <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
        <Link
          href="/"
          aria-label="Go to homepage"
          title="Go to homepage"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/30 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none md:h-9 md:w-9"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
        </Link>
        <ThemeToggle className="border-white/30 bg-white/15 text-white backdrop-blur-md hover:bg-white/25 hover:text-white" />
      </div>

      <Link
        href="/"
        className="relative z-10 mb-6 flex items-center gap-2.5 font-bold tracking-tight text-white"
      >
        <BrandLogo variant="light" className="h-10 w-10" />
        <span className="text-lg">3J Infotech Careers</span>
      </Link>

      <div className="relative z-10 flex w-full justify-center">
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  );
}
