import { describe, expect, it } from "vitest";
import {
  applyMultiSort,
  toggleSortKey,
  type SortCriterion,
} from "@/lib/admin/sorting";

describe("CRM multi-sort utilities", () => {
  interface Row {
    domain: string;
    exp: number;
    salary: number | null;
    name: string;
  }

  const rows: Row[] = [
    { domain: "Engineering", exp: 3, salary: 1200000, name: "Bina" },
    { domain: "Cloud", exp: 5, salary: null, name: "Aman" },
    { domain: "Engineering", exp: 7, salary: 1800000, name: "Chetan" },
    { domain: "Engineering", exp: 7, salary: 1500000, name: "Divya" },
  ];

  it("applies stacked multi-criteria sort with null values last", () => {
    const criteria: SortCriterion<"domain" | "exp" | "salary">[] = [
      { key: "domain", dir: "asc" },
      { key: "exp", dir: "desc" },
      { key: "salary", dir: "asc" },
    ];

    const sorted = applyMultiSort(rows, criteria, {
      domain: (r) => r.domain,
      exp: (r) => r.exp,
      salary: (r) => r.salary,
    });

    expect(sorted.map((r) => r.name)).toEqual([
      "Aman",
      "Divya",
      "Chetan",
      "Bina",
    ]);

    const salaryDesc = applyMultiSort<Row, "domain" | "exp" | "salary">(
      rows,
      [{ key: "salary", dir: "desc" }],
      {
        domain: (r) => r.domain,
        exp: (r) => r.exp,
        salary: (r) => r.salary,
      }
    );
    expect(salaryDesc[salaryDesc.length - 1]?.name).toBe("Aman");
  });

  it("toggles primary sort direction and stacks with shift mode", () => {
    let criteria: SortCriterion<"domain" | "exp">[] = [
      { key: "domain", dir: "asc" },
    ];
    criteria = toggleSortKey(criteria, "domain", "asc", false);
    expect(criteria).toEqual([{ key: "domain", dir: "desc" }]);

    criteria = toggleSortKey(criteria, "exp", "desc", true);
    expect(criteria).toEqual([
      { key: "domain", dir: "desc" },
      { key: "exp", dir: "desc" },
    ]);
  });
});
