import type { SortCriterion } from "./sorting";
export const PAGE_SIZE = 50;
export const sortColumns = {
  created_at: "created_at",
  full_name: "name_sort",
  job: "job_sort",
  domain: "domain_sort",
  experience_years: "experience_years",
  expected_salary: "expected_salary",
  status: "stage_sort",
} as const;
export type ApplicantSortKey = keyof typeof sortColumns;
export const defaultOrder: SortCriterion<ApplicantSortKey>[] = [
  { key: "created_at", dir: "desc" },
];
export function encodeSort(order: SortCriterion<ApplicantSortKey>[]) {
  return order.map(({ key, dir }) => key + "." + dir).join(",");
}
export const csvFields = {
  id: "Application ID",
  full_name: "Full Name",
  email: "Email",
  phone: "Phone",
  job_title: "Job Title",
  domain_name: "Domain",
  experience_years: "Experience (Years)",
  qualification: "Qualification",
  expected_salary: "Expected Salary",
  salary_currency: "Currency",
  salary_period: "Period",
  additional_remarks: "Additional Remarks",
  status: "Pipeline Status",
  consent_at: "Consent Timestamp",
  created_at: "Applied At",
};
export type CsvField = keyof typeof csvFields;
export const allFields = Object.keys(csvFields) as CsvField[];
