export type SortDirection = "asc" | "desc";

export interface SortCriterion<K extends string = string> {
  key: K;
  dir: SortDirection;
}

function compareValues(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
  dir: SortDirection
): number {
  const aMissing = a === null || a === undefined || a === "";
  const bMissing = b === null || b === undefined || b === "";

  if (aMissing && bMissing) return 0;
  // Always keep null/empty values at the end for cleaner CRM scanning.
  if (aMissing) return 1;
  if (bMissing) return -1;

  let base = 0;
  if (typeof a === "number" && typeof b === "number") {
    base = a - b;
  } else {
    base = String(a).localeCompare(String(b), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  }

  return dir === "asc" ? base : -base;
}

/**
 * Pure multi-criteria comparator that sorts items sequentially across `criteria`.
 */
export function applyMultiSort<T, K extends string>(
  items: readonly T[],
  criteria: readonly SortCriterion<K>[],
  extractors: Record<K, (item: T) => string | number | null | undefined>
): T[] {
  if (criteria.length === 0) return [...items];

  return [...items].sort((left, right) => {
    for (const criterion of criteria) {
      const getVal = extractors[criterion.key];
      if (!getVal) continue;
      const cmp = compareValues(getVal(left), getVal(right), criterion.dir);
      if (cmp !== 0) return cmp;
    }
    return 0;
  });
}

export function toggleSortKey<K extends string>(
  current: readonly SortCriterion<K>[],
  key: K,
  defaultDir: SortDirection = "asc",
  stack = false
): SortCriterion<K>[] {
  const existingIdx = current.findIndex((c) => c.key === key);

  if (!stack) {
    if (existingIdx === 0) {
      const nextDir: SortDirection = current[0]!.dir === "asc" ? "desc" : "asc";
      return [{ key, dir: nextDir }, ...current.slice(1)];
    }
    return [{ key, dir: defaultDir }];
  }

  if (existingIdx >= 0) {
    return current.map((c, idx) =>
      idx === existingIdx ? { key, dir: c.dir === "asc" ? "desc" : "asc" } : c
    );
  }

  return [...current, { key, dir: defaultDir }];
}
