import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Terms of use for the 3J Infotech Solutions Careers Portal.",
};

export default function TermsPage() {
  return (
    <article className="text-muted-foreground mx-auto max-w-3xl space-y-5 px-4 py-12 text-sm leading-relaxed sm:px-6">
      <h1 className="text-brand-navy text-3xl font-bold tracking-tight">
        Terms of Use
      </h1>
      <p>
        By browsing or submitting an application on the 3J Infotech Solutions
        Careers Portal, you confirm that all information and documents submitted
        are accurate and belong to you.
      </p>
      <p>
        Automated scraping, spamming, duplicate automated submissions, or
        uploading malicious files is strictly prohibited and may result in
        blocked access.
      </p>
    </article>
  );
}
