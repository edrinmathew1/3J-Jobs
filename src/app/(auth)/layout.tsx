export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="bg-brand-ice flex min-h-screen items-center justify-center px-4 py-12">
      <div className="border-border bg-card w-full max-w-md rounded-xl border p-6 shadow-xs">
        {children}
      </div>
    </div>
  );
}
