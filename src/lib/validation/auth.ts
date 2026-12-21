import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";
import {
  ALLOWED_RESUME_MIME_TYPES,
  MAX_RESUME_BYTES,
  getResumeExtension,
} from "@/lib/security/resume";

export function isValidPhoneNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const parsed = parsePhoneNumberFromString(trimmed, "IN");
  return Boolean(parsed && parsed.isValid());
}

export function normalizePhoneNumber(value: string): string {
  const parsed = parsePhoneNumberFromString(value.trim(), "IN");
  return parsed ? parsed.number : value.trim();
}

export const phoneSchema = z
  .string()
  .trim()
  .min(7, "Please enter a valid phone number.")
  .max(24, "Phone number is too long.")
  .refine(isValidPhoneNumber, {
    message: "Please enter a valid phone number (e.g. +91 98765 43210).",
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.")
  .max(254, "Email address is too long.");

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .max(128, "Password is too long.");

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(128),
  turnstileToken: z.string().optional(),
});

export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name is too long."),
  phone: phoneSchema,
  email: emailSchema,
  password: passwordSchema,
  domainId: z
    .string()
    .uuid("Please select a valid domain.")
    .optional()
    .or(z.literal("")),
  expectedSalary: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z
      .number()
      .min(0, "Expected salary cannot be negative.")
      .max(100000000, "Expected salary is out of range.")
      .nullable()
  ),
  salaryCurrency: z.enum(["INR", "USD"]).default("INR"),
  salaryPeriod: z.enum(["year", "month", "hour"]).default("year"),
  experienceYears: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? 0 : Number(v)),
    z
      .number()
      .min(0, "Experience cannot be negative.")
      .max(60, "Experience cannot exceed 60 years.")
  ),
  qualification: z
    .string()
    .trim()
    .min(2, "Please enter your highest qualification.")
    .max(120, "Qualification is too long."),
  consentAccepted: z.boolean().refine((v) => v === true, {
    message: "You must agree to the Privacy Policy to create an account.",
  }),
  turnstileToken: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
  turnstileToken: z.string().optional(),
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120),
  phone: phoneSchema,
  domainId: z
    .string()
    .uuid("Please select a valid domain.")
    .optional()
    .or(z.literal("")),
  expectedSalary: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().min(0).max(100000000).nullable()
  ),
  salaryCurrency: z.enum(["INR", "USD"]).default("INR"),
  salaryPeriod: z.enum(["year", "month", "hour"]).default("year"),
  experienceYears: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? 0 : Number(v)),
    z.number().min(0).max(60)
  ),
  qualification: z
    .string()
    .trim()
    .min(2, "Please enter your highest qualification.")
    .max(120),
});

export const resumeUploadRequestSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .refine((name) => getResumeExtension(name) !== null, {
      message: "Resume must be a .pdf, .doc, or .docx file.",
    }),
  fileType: z
    .string()
    .trim()
    .refine(
      (mime) =>
        (ALLOWED_RESUME_MIME_TYPES as readonly string[]).includes(
          mime.toLowerCase()
        ),
      {
        message: "Unsupported file format. Upload PDF, DOC, or DOCX.",
      }
    ),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(MAX_RESUME_BYTES, "Resume size must not exceed 5 MB."),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ResumeUploadRequestInput = z.infer<
  typeof resumeUploadRequestSchema
>;
