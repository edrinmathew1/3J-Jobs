import { sanitizeJobHtml } from "@/lib/security/sanitize-html";
import type { PublicJobDetail } from "./queries";

const SCHEMA_EMPLOYMENT_TYPE: Record<string, string> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  contract: "CONTRACTOR",
  internship: "INTERN",
};

const SCHEMA_SALARY_UNIT: Record<string, string> = {
  year: "YEAR",
  month: "MONTH",
  hour: "HOUR",
};

/** Build schema.org JobPosting structured data for Google Jobs SEO. */
export function buildJobPostingJsonLd(
  job: PublicJobDetail,
  siteUrl: string
): Record<string, unknown> {
  const baseUrl = siteUrl.replace(/\/$/, "");
  const cleanDescription = sanitizeJobHtml(job.jd_html);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title,
    description: cleanDescription,
    identifier: {
      "@type": "PropertyValue",
      name: "3J Infotech Solutions",
      value: job.id,
    },
    datePosted: (job.published_at ?? job.created_at).slice(0, 10),
    employmentType: SCHEMA_EMPLOYMENT_TYPE[job.job_type] ?? "FULL_TIME",
    hiringOrganization: {
      "@type": "Organization",
      name: "3J Infotech Solutions",
      sameAs: baseUrl,
    },
    url: `${baseUrl}/jobs/${job.slug}`,
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location,
        addressCountry: "IN",
      },
    },
  };

  if (job.closing_date) {
    jsonLd.validThrough = `${job.closing_date}T23:59:59Z`;
  }

  if (job.work_mode === "remote") {
    jsonLd.jobLocationType = "TELECOMMUTE";
  }

  if (job.show_salary && (job.salary_min !== null || job.salary_max !== null)) {
    const valueSpec: Record<string, unknown> = {
      "@type": "QuantitativeValue",
      unitText: SCHEMA_SALARY_UNIT[job.salary_period] ?? "YEAR",
    };
    if (job.salary_min !== null && job.salary_max !== null) {
      valueSpec.minValue = job.salary_min;
      valueSpec.maxValue = job.salary_max;
    } else if (job.salary_min !== null) {
      valueSpec.value = job.salary_min;
    } else if (job.salary_max !== null) {
      valueSpec.value = job.salary_max;
    }

    jsonLd.baseSalary = {
      "@type": "MonetaryAmount",
      currency: job.salary_currency,
      value: valueSpec,
    };
  }

  return jsonLd;
}

/** Serialize JSON-LD safely for embedding inside a <script type="application/ld+json"> tag. */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
