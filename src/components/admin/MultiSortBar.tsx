"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Plus, X } from "lucide-react";
import type { SortCriterion, SortDirection } from "@/lib/admin/sorting";

export interface SortFieldOption<K extends string> {
  key: K;
  label: string;
  defaultDir: SortDirection;
}

interface MultiSortBarProps<K extends string> {
  options: readonly SortFieldOption<K>[];
  criteria: readonly SortCriterion<K>[];
  onChange: (next: SortCriterion<K>[]) => void;
  label?: string;
}

export function MultiSortBar<K extends string>({
  options,
  criteria,
  onChange,
  label = "Multi-sort",
}: MultiSortBarProps<K>) {
  const available = options.filter(
    (opt) => !criteria.some((c) => c.key === opt.key)
  );
  const labelByKey = new Map(options.map((o) => [o.key, o.label]));

  function flipDirection(key: K) {
    onChange(
      criteria.map((c) =>
        c.key === key ? { ...c, dir: c.dir === "asc" ? "desc" : "asc" } : c
      )
    );
  }

  function removeKey(key: K) {
    onChange(criteria.filter((c) => c.key !== key));
  }

  function addCriterion(key: string) {
    if (!key) return;
    const opt = options.find((o) => o.key === key);
    if (!opt) return;
    onChange([...criteria, { key: opt.key, dir: opt.defaultDir }]);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground inline-flex items-center gap-1 font-medium">
        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
        {label}:
      </span>

      {criteria.map((c, idx) => (
        <div
          key={c.key}
          className="border-border bg-secondary/70 text-foreground inline-flex items-center gap-1 rounded-md border px-2 py-1"
        >
          <span className="text-muted-foreground text-[10px] font-semibold">
            {idx + 1}.
          </span>
          <button
            type="button"
            onClick={() => flipDirection(c.key)}
            className="inline-flex items-center gap-1 font-medium hover:underline"
            title={`Toggle ${labelByKey.get(c.key) ?? c.key} order`}
          >
            <span>{labelByKey.get(c.key) ?? c.key}</span>
            {c.dir === "asc" ? (
              <ArrowUp className="text-primary h-3 w-3" aria-hidden="true" />
            ) : (
              <ArrowDown className="text-primary h-3 w-3" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => removeKey(c.key)}
            aria-label={`Remove ${labelByKey.get(c.key) ?? c.key} sort`}
            className="text-muted-foreground hover:text-foreground ml-0.5 rounded p-0.5"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      ))}

      {available.length > 0 && (
        <div className="relative inline-flex items-center">
          <Plus
            className="text-muted-foreground pointer-events-none absolute left-2 h-3 w-3"
            aria-hidden="true"
          />
          <select
            value=""
            aria-label="Add sort criterion"
            onChange={(e) => addCriterion(e.target.value)}
            className="border-input bg-background text-muted-foreground hover:text-foreground h-7 rounded-md border pr-2 pl-6 text-xs"
          >
            <option value="">Add sort...</option>
            {available.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {criteria.length > 1 && (
        <button
          type="button"
          onClick={() => onChange([])}
          className="text-muted-foreground hover:text-foreground underline"
        >
          Reset sort
        </button>
      )}
    </div>
  );
}
