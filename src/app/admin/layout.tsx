import type { Metadata } from "next";
import { headers } from "next/headers";
import { CrmThemeProvider } from "@/components/admin/CrmThemeProvider";

export const metadata: Metadata = {
  title: {
    default: "3J Infotech Talent CRM",
    template: "%s | 3J CRM",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const hdrs = await headers();
  const nonce = hdrs.get("x-nonce") ?? undefined;
  return <CrmThemeProvider nonce={nonce}>{children}</CrmThemeProvider>;
}
