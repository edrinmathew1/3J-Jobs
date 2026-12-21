import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How 3J Infotech Solutions collects, stores, and protects candidate data under India DPDP Act 2023.",
};

export default function PrivacyPolicyPage() {
  return (
    <article className="text-muted-foreground mx-auto max-w-3xl space-y-5 px-4 py-12 text-sm leading-relaxed sm:px-6">
      <h1 className="text-brand-navy text-3xl font-bold tracking-tight">
        Privacy Policy (DPDP Act 2023)
      </h1>
      <p>
        3J Infotech Solutions respects your privacy and processes candidate
        personal data strictly for recruitment and hiring evaluation in
        accordance with the Digital Personal Data Protection (DPDP) Act, 2023.
      </p>

      <h2 className="text-brand-navy pt-2 text-lg font-semibold">
        1. Data We Collect
      </h2>
      <p>
        We collect only the details required to evaluate your job application:
        full name, phone number, email address, resume document, professional
        domain, expected salary (optional), years of experience, and highest
        qualification, along with your explicit consent timestamp.
      </p>

      <h2 className="text-brand-navy pt-2 text-lg font-semibold">
        2. Storage & Access Controls
      </h2>
      <p>
        Resumes are stored in a private encrypted storage bucket with no public
        URLs. Only authorized 3J Infotech recruiting staff can inspect
        applications via short-lived, audit-logged download links.
      </p>

      <h2 className="text-brand-navy pt-2 text-lg font-semibold">
        3. Retention & Your Rights
      </h2>
      <p>
        Rejected applications and their associated resumes are automatically
        purged after 12 months. Registered candidates can export their personal
        data or permanently delete their account and stored resume at any time
        from their Account settings.
      </p>
    </article>
  );
}
