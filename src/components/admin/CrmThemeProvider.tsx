"use client";

import { ThemeProvider } from "next-themes";

export function CrmThemeProvider({
  children,
  nonce,
}: {
  children: React.ReactNode;
  nonce?: string;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      nonce={nonce}
    >
      {children}
    </ThemeProvider>
  );
}
