"use client";

import { usePathname } from "next/navigation";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Keep /login and /signup on the same transition key so the 3D card flip
  // isn't interrupted by a page fade-in when switching modes.
  const transitionKey =
    pathname === "/login" || pathname === "/signup" ? "auth-flip" : pathname;

  return (
    <div key={transitionKey} className="page-fade-in">
      {children}
    </div>
  );
}
