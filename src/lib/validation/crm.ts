import { z } from "zod";

export const APPLICATION_STATUSES = [
  "new",
  "reviewed",
  "shortlisted",
  "interview",
  "offered",
  "hired",
  "rejected",
] as const;

export const JOB_STATUSES = [
  "draft",
  "published",
  "closed",
  "archived",
] as const;

export const STAFF_ROLES = ["recruiter", "admin", "super_admin"] as const;

export const jobFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters.")
      .max(140),
    slug: z
      .string()
      .trim()
      .min(3, "Slug must be at least 3 characters.")
      .max(140)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must contain only lowercase letters, numbers, and hyphens."
      ),
    domainId: z.string().uuid("Please select a valid domain."),
    location: z.string().trim().min(2, "Location is required.").max(120),
    workMode: z.enum(["onsite", "hybrid", "remote"]),
    jobType: z.enum(["full_time", "part_time", "contract", "internship"]),
    experienceMin: z.coerce.number().min(0).max(60),
    experienceMax: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
      z.number().min(0).max(60).nullable()
    ),
    salaryMin: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
      z.number().min(0).max(1000000000).nullable()
    ),
    salaryMax: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
      z.number().min(0).max(1000000000).nullable()
    ),
    salaryCurrency: z.enum(["INR", "USD"]).default("INR"),
    salaryPeriod: z.enum(["year", "month", "hour"]).default("year"),
    showSalary: z.boolean().default(false),
    openings: z.coerce.number().int().min(1).max(500),
    jdHtml: z
      .string()
      .trim()
      .min(20, "Job description must be at least 20 characters.")
      .max(50000),
    requirements: z.string().trim().max(10000).default(""),
    closingDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Closing date must be YYYY-MM-DD.")
      .optional()
      .or(z.literal("")),
    status: z.enum(JOB_STATUSES).default("draft"),
  })
  .refine(
    (d) => d.experienceMax === null || d.experienceMax >= d.experienceMin,
    {
      message:
        "Max experience must be greater than or equal to min experience.",
      path: ["experienceMax"],
    }
  )
  .refine(
    (d) =>
      d.salaryMax === null ||
      d.salaryMin === null ||
      d.salaryMax >= d.salaryMin,
    {
      message: "Max salary must be greater than or equal to min salary.",
      path: ["salaryMax"],
    }
  );

export const domainSchema = z.object({
  name: z.string().trim().min(2, "Domain name is too short.").max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug format."),
  isActive: z.boolean().default(true),
});

export const applicationStatusUpdateSchema = z.object({
  applicationIds: z.array(z.string().uuid()).min(1).max(100),
  status: z.enum(APPLICATION_STATUSES),
});

export const applicationNoteSchema = z.object({
  applicationId: z.string().uuid(),
  note: z.string().trim().min(1, "Note cannot be empty.").max(4000),
});

export const inviteStaffSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid work email."),
  role: z.enum(STAFF_ROLES),
});

export const updateStaffSchema = z.object({
  staffId: z.string().uuid(),
  role: z.enum(STAFF_ROLES),
  isActive: z.boolean(),
});

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export type JobFormInput = z.infer<typeof jobFormSchema>;
export type DomainFormInput = z.infer<typeof domainSchema>;
