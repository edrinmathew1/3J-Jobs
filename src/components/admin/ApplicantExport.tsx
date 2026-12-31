"use client";
import { useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  csvFields,
  allFields,
  type CsvField,
} from "@/lib/admin/applicant-options";

export function ApplicantExport({
  query,
  selected = [],
  visible = [],
  total,
  disabled = false,
  label = "Matching applications",
}: {
  query: string;
  selected?: string[];
  visible?: string[];
  total: number;
  disabled?: boolean;
  label?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [scope, setScope] = useState("matches");
  const [amount, setAmount] = useState("all");
  const [custom, setCustom] = useState("100");
  const [fields, setFields] = useState<CsvField[]>(allFields);
  const params = new URLSearchParams(query);
  const ids = scope === "selected" ? selected : scope === "page" ? visible : [];
  const subset = scope === "selected" || scope === "page";
  if (scope === "all")
    for (const key of Array.from(params.keys()))
      if (key !== "view" && key !== "sort") params.delete(key);
  if (subset) params.set("ids", ids.join(","));
  else if (amount !== "all")
    params.set("limit", amount === "custom" ? custom : amount);
  params.set(
    "fields",
    allFields.filter((key) => fields.includes(key)).join(",")
  );
  const valid =
    fields.length > 0 &&
    !disabled &&
    (subset
      ? ids.length > 0
      : (scope === "all" || total > 0) &&
        (amount !== "custom" ||
          (Number.isSafeInteger(Number(custom)) && Number(custom) > 0)));
  const view = params.get("view") === "trash" ? "trashed" : "active";
  return (
    <div className="ml-auto">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => {
          setScope("matches");
          dialog.current?.showModal();
        }}
      >
        <Download className="h-4 w-4" aria-hidden />
        Export CSV
      </Button>
      <dialog
        aria-labelledby="csv-title"
        ref={dialog}
        className="bg-card text-foreground border-border m-auto max-h-[90dvh] w-[min(94vw,34rem)] space-y-5 overflow-auto rounded-xl border p-5 shadow-xl backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold" id="csv-title">
            Export applications
          </h2>
          <button
            aria-label="Close export"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <label className="block text-sm font-medium">
          Applications
          <select
            className="border-input bg-background mt-1 block w-full rounded-md border p-2"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="matches">
              {label} ({total})
            </option>
            {!!visible.length && (
              <option value="page">This page ({visible.length})</option>
            )}
            {!!selected.length && (
              <option value="selected">Checked rows ({selected.length})</option>
            )}
            <option value="all">
              All {view} applications (ignore filters)
            </option>
          </select>
        </label>
        {!subset && (
          <div className="flex gap-3">
            <label className="flex-1 text-sm font-medium">
              Rows in current sort order
              <select
                className="border-input bg-background mt-1 block w-full rounded-md border p-2"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              >
                <option value="all">All rows</option>
                {[50, 100, 500, 1000, 5000].map((n) => (
                  <option key={n} value={n}>
                    First {n}
                  </option>
                ))}
                <option value="custom">Custom limit</option>
              </select>
            </label>
            {amount === "custom" && (
              <label className="text-sm font-medium">
                Maximum rows
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  className="border-input bg-background mt-1 block w-28 rounded-md border p-2"
                />
              </label>
            )}
          </div>
        )}
        <fieldset>
          <legend className="text-sm font-semibold">
            Columns ({fields.length})
          </legend>
          <div className="text-primary my-2 flex gap-4 text-xs font-medium">
            <button onClick={() => setFields(allFields)}>Select all</button>
            <button
              onClick={() =>
                setFields([
                  "full_name",
                  "email",
                  "phone",
                  "job_title",
                  "status",
                ])
              }
            >
              Contact list
            </button>
            <button onClick={() => setFields([])}>Clear</button>
          </div>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            {allFields.map((key) => (
              <label key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fields.includes(key)}
                  onChange={(e) =>
                    setFields(
                      e.target.checked
                        ? [...fields, key]
                        : fields.filter((f) => f !== key)
                    )
                  }
                />
                {csvFields[key]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex items-center justify-end gap-4 text-sm">
          {!fields.length && (
            <span role="alert">Choose at least one column.</span>
          )}
          <button onClick={() => dialog.current?.close()}>Cancel</button>
          {valid ? (
            <a
              className="bg-primary text-primary-foreground rounded-md px-4 py-2 font-semibold"
              href={"/api/admin/applicants/export?" + params}
              download
            >
              Download CSV
            </a>
          ) : (
            <Button disabled>Download CSV</Button>
          )}
        </div>
      </dialog>
    </div>
  );
}
