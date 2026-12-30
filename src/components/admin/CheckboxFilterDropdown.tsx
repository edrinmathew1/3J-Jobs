"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxFilterOption {
  value: string;
  label: string;
  count?: number;
}

interface CheckboxFilterDropdownProps {
  label: string;
  placeholder?: string;
  options: readonly CheckboxFilterOption[];
  selected: string[];
  onChange: (nextSelected: string[]) => void;
  searchable?: boolean;
  className?: string;
}

export function CheckboxFilterDropdown({
  label,
  placeholder,
  options,
  selected,
  onChange,
  searchable = false,
  className,
}: CheckboxFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [open]);

  const showSearch = searchable || options.length > 6;
  const visibleOptions = useMemo(() => {
    const clean = search.trim().toLowerCase();
    if (!clean) return options;
    return options.filter((o) => o.label.toLowerCase().includes(clean));
  }, [options, search]);

  function toggleValue(value: string) {
    if (selected.includes(value)) {
      onChange(selected.filter((item) => item !== value));
    } else {
      onChange([...selected, value]);
    }
  }

  const triggerText = useMemo(() => {
    if (selected.length === 0) {
      return placeholder ?? `All ${label.toLowerCase()}`;
    }
    if (selected.length === 1) {
      const match = options.find((o) => o.value === selected[0]);
      return match ? match.label : `${label} (1)`;
    }
    return `${label} (${selected.length})`;
  }, [label, options, placeholder, selected]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Filter by ${label}`}
        aria-expanded={open}
        aria-haspopup="true"
        className={cn(
          "border-input bg-background hover:border-primary/60 flex h-9 min-w-[155px] items-center justify-between gap-2 rounded-md border px-3 text-sm transition-colors",
          selected.length > 0 && "border-primary/60 bg-secondary/40 font-medium"
        )}
      >
        <span className="flex items-center gap-1.5 truncate">
          <span className="truncate">{triggerText}</span>
          {selected.length > 0 && (
            <span className="bg-primary text-primary-foreground inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold">
              {selected.length}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "text-muted-foreground h-4 w-4 shrink-0 transition-transform",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="group"
          aria-label={`${label} options`}
          className="border-border bg-card text-card-foreground absolute left-0 z-40 mt-1.5 w-64 max-w-[85vw] rounded-xl border p-2 shadow-lg"
        >
          <div className="border-border mb-1.5 flex items-center justify-between border-b px-1 pb-1.5 text-xs">
            <span className="text-muted-foreground font-semibold">{label}</span>
            <div className="flex items-center gap-2">
              {options.length > 0 && selected.length < options.length && (
                <button
                  type="button"
                  onClick={() => onChange(options.map((o) => o.value))}
                  className="text-primary font-medium hover:underline"
                >
                  Select all
                </button>
              )}
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-muted-foreground hover:text-foreground underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {showSearch && (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              aria-label={`Search ${label.toLowerCase()} filter`}
              className="border-input bg-background mb-1.5 h-8 w-full rounded-md border px-2.5 text-xs"
            />
          )}

          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {visibleOptions.length === 0 ? (
              <p className="text-muted-foreground px-2 py-3 text-center text-xs">
                No matching options
              </p>
            ) : (
              visibleOptions.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={cn(
                      "hover:bg-secondary/60 flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors",
                      checked && "bg-primary/10 font-medium"
                    )}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleValue(opt.value)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          "border-input flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-background"
                        )}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className="truncate capitalize">{opt.label}</span>
                    </span>
                    {opt.count !== undefined && (
                      <span className="text-muted-foreground text-[11px]">
                        {opt.count}
                      </span>
                    )}
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
