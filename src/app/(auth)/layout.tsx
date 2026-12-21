import Link from "next/link";
import { Briefcase } from "lucide-react";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0a1d44] via-[#1d4ed8] to-[#60a5fa] px-4 py-10">
      {/* Soft ambient glass orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-white/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-sky-200/25 blur-3xl"
      />

      <Link
        href="/"
        className="relative z-10 mb-6 flex items-center gap-2.5 font-bold tracking-tight text-white"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/30 bg-white/15 backdrop-blur-md">
          <Briefcase className="h-5 w-5 text-white" aria-hidden="true" />
        </span>
        <span className="text-lg">3J Infotech Careers</span>
      </Link>

      <div className="relative z-10 flex w-full justify-center">{children}</div>
    </div>
  );
}
