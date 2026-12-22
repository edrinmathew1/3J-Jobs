import type { Metadata } from "next";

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

export default function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
