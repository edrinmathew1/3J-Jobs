import { z } from "zod";
import {
  emailSchema,
  normalizePhoneNumber,
  phoneSchema,
  resumeUploadRequestSchema,
} from "@/lib/validation/auth";

export {
  emailSchema,
  normalizePhoneNumber,
  phoneSchema,
  resumeUploadRequestSchema,
};

export const applicationFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name is too long."),
  phone: phoneSchema,
  email: emailSchema,
  domainId: z.string().uuid("Please select a valid domain."),
  expectedSalary: z.preprocess(
    (v) => {
      if (v === "" || v === null || v === undefined) return null;
      const num = typeof v === "number" ? v : Number(v);
      return Number.isFinite(num) ? num : NaN;
    },
    z
      .number({ message: "Expected salary must be a valid number." })
      .min(0, "Expected salary cannot be negative.")
      .max(100000000, "Expected salary is out of range.")
      .nullable()
  ),
  salaryCurrency: z.enum(["INR", "USD"]).default("INR"),
  salaryPeriod: z.enum(["year", "month"]).default("year"),
  experienceYears: z.preprocess(
    (v) => {
      if (v === "" || v === null || v === undefined) return undefined;
      const num = typeof v === "number" ? v : Number(v);
      return Number.isFinite(num) ? num : NaN;
    },
    z
      .number({ message: "Please enter your years of experience." })
      .min(0, "Experience cannot be negative.")
      .max(60, "Experience cannot exceed 60 years.")
  ),
  qualification: z
    .string()
    .trim()
    .min(2, "Please enter your highest qualification.")
    .max(120, "Qualification is too long."),
  additionalRemarks: z.preprocess(
    (v) => {
      if (v === "" || v === null || v === undefined) return null;
      return typeof v === "string" ? v.trim() : v;
    },
    z
      .string()
      .max(1000, "Additional remarks must be 1000 characters or fewer.")
      .nullable()
  ),
  consentAccepted: z.boolean().refine((v) => v === true, {
    message: "You must agree to the Privacy Policy to submit your application.",
  }),
});

export const submitApplicationSchema = applicationFormSchema.extend({
  jobId: z.string().uuid("Invalid job identifier."),
  resumePath: z
    .string()
    .trim()
    .min(1, "Please upload your resume.")
    .max(500, "Invalid resume path."),
  resumeSource: z.enum(["upload", "profile"]).default("upload"),
  turnstileToken: z.string().optional(),
});

export type ApplicationFormValues = z.input<typeof applicationFormSchema>;
export type ApplicationFormOutput = z.output<typeof applicationFormSchema>;
export type SubmitApplicationInput = z.input<typeof submitApplicationSchema>;
