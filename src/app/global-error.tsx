"use client";

import { AlertTriangle } from "lucide-react";

export default function RootGlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center font-sans text-slate-900 dark:bg-black dark:text-white">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-[#262626] dark:bg-[#111111]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#0f295c] dark:text-white">
            Application Error
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-[#a3a3a3]">
            An unexpected error occurred. Refresh the page to continue.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#1d4ed8] px-5 text-sm font-medium text-white hover:bg-[#1e40af]"
          >
            Reload App
          </button>
        </div>
      </body>
    </html>
  );
}
