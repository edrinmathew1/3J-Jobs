"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  addApplicantNoteAction,
  deleteApplicantNoteAction,
  getApplicantDetailAction,
  getApplicantResumeUrlAction,
  moveApplicationsToTrashAction,
  permanentlyDeleteApplicationsAction,
  restoreApplicationsFromTrashAction,
  updateApplicantsStatusAction,
  type ApplicantDetailData,
} from "@/actions/crm-applicants";
import {
  MultiSortBar,
  type SortFieldOption,
} from "@/components/admin/MultiSortBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  applyMultiSort,
  toggleSortKey,
  type SortCriterion,
} from "@/lib/admin/sorting";
import type { ApplicationStatus } from "@/lib/supabase/database.types";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";

export interface ApplicantListRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  experience_years: number;
  expected_salary?: number | null;
  salary_currency?: string;
  salary_period?: string;
  qualification: string;
  status: ApplicationStatus;
  created_at: string;
  job: { id: string; title: string } | null;
  domain: { id: string; name: string } | null;
}

type ApplicantSortKey =
  | "created_at"
  | "full_name"
  | "job"
  | "domain"
  | "experience_years"
  | "expected_salary"
  | "status";

const APPLICANT_SORT_OPTIONS: readonly SortFieldOption<ApplicantSortKey>[] = [
  { key: "created_at", label: "Applied Date", defaultDir: "desc" },
  { key: "domain", label: "Domain", defaultDir: "asc" },
  { key: "status", label: "Status", defaultDir: "asc" },
  { key: "job", label: "Job Title", defaultDir: "asc" },
  { key: "experience_years", label: "Experience", defaultDir: "desc" },
  { key: "expected_salary", label: "Expected Salary", defaultDir: "desc" },
  { key: "full_name", label: "Candidate Name", defaultDir: "asc" },
];

const APP_STATUS_RANK: Record<ApplicationStatus, number> = {
  new: 1,
  reviewed: 2,
  shortlisted: 3,
  interview: 4,
  offered: 5,
  hired: 6,
  rejected: 7,
};

interface ApplicantsWorkspaceProps {
  initialRows: ApplicantListRow[];
  view?: "active" | "trash";
  canPermanentDelete?: boolean;
}

export function ApplicantsWorkspace({
  initialRows,
  view = "active",
  canPermanentDelete = false,
}: ApplicantsWorkspaceProps) {
  const router = useRouter();
  const [rows, setRows] = useState<ApplicantListRow[]>(initialRows);

  useEffect(() => {
    setRows(initialRows);
    setSelectedIds([]);
  }, [initialRows]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortCriteria, setSortCriteria] = useState<
    SortCriterion<ApplicantSortKey>[]
  >([{ key: "created_at", dir: "desc" }]);
  const [bulkStatus, setBulkStatus] = useState<ApplicationStatus>("reviewed");
  const [bulkSaving, setBulkSaving] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [detail, setDetail] = useState<ApplicantDetailData | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [signedResumeLink, setSignedResumeLink] = useState<string | null>(null);

  const sortedRows = useMemo(
    () =>
      applyMultiSort(rows, sortCriteria, {
        created_at: (r) => r.created_at,
        full_name: (r) => r.full_name,
        job: (r) => r.job?.title ?? "",
        domain: (r) => r.domain?.name ?? "",
        experience_years: (r) => r.experience_years,
        expected_salary: (r) => r.expected_salary ?? null,
        status: (r) => APP_STATUS_RANK[r.status] ?? 99,
      }),
    [rows, sortCriteria]
  );

  function handleHeaderSort(
    key: ApplicantSortKey,
    defaultDir: "asc" | "desc",
    e: React.MouseEvent
  ) {
    setSortCriteria((curr) => toggleSortKey(curr, key, defaultDir, e.shiftKey));
  }

  function renderSortIndicator(key: ApplicantSortKey) {
    const idx = sortCriteria.findIndex((c) => c.key === key);
    if (idx === -1) return null;
    const item = sortCriteria[idx]!;
    return (
      <span className="text-primary ml-1 inline-flex items-center gap-0.5 text-[10px]">
        {item.dir === "asc" ? (
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        )}
        {sortCriteria.length > 1 && <span>{idx + 1}</span>}
      </span>
    );
  }

  const allSelected =
    sortedRows.length > 0 && selectedIds.length === sortedRows.length;

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sortedRows.map((r) => r.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleStatusChange(
    ids: string[],
    nextStatus: ApplicationStatus
  ) {
    if (ids.length === 0) return;
    const prevRows = rows;
    // Optimistic UI update
    setRows((curr) =>
      curr.map((r) => (ids.includes(r.id) ? { ...r, status: nextStatus } : r))
    );
    if (detail && ids.includes(detail.id)) {
      setDetail({ ...detail, status: nextStatus });
    }

    setBulkSaving(true);
    try {
      const res = await updateApplicantsStatusAction({
        applicationIds: ids,
        status: nextStatus,
      });
      if (!res.ok) {
        setRows(prevRows);
        window.alert(res.message ?? "Status update failed.");
        return;
      }
      setSelectedIds([]);
      router.refresh();
    } finally {
      setBulkSaving(false);
    }
  }

  async function runRowRemovalMutation(
    ids: string[],
    actionFn: (input: {
      applicationIds: string[];
    }) => Promise<{ ok: boolean; message?: string }>
  ) {
    if (ids.length === 0) return;
    const prevRows = rows;
    setRows((curr) => curr.filter((r) => !ids.includes(r.id)));
    setSelectedIds((curr) => curr.filter((id) => !ids.includes(id)));
    if (detail && ids.includes(detail.id)) {
      setDrawerOpen(false);
      setDetail(null);
    }

    setBulkSaving(true);
    try {
      const res = await actionFn({ applicationIds: ids });
      if (!res.ok) {
        setRows(prevRows);
        window.alert(res.message ?? "Action failed.");
        return;
      }
      router.refresh();
    } finally {
      setBulkSaving(false);
    }
  }

  async function handleMoveToTrash(ids: string[]) {
    await runRowRemovalMutation(ids, moveApplicationsToTrashAction);
  }

  async function handleRestore(ids: string[]) {
    await runRowRemovalMutation(ids, restoreApplicationsFromTrashAction);
  }

  async function handlePermanentDelete(ids: string[]) {
    if (
      !window.confirm(
        `Permanently delete ${ids.length} application(s) and their resume file(s)? This cannot be undone.`
      )
    ) {
      return;
    }
    await runRowRemovalMutation(ids, permanentlyDeleteApplicationsAction);
  }

  async function openDrawer(applicationId: string) {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setDrawerError(null);
    setSignedResumeLink(null);
    try {
      const res = await getApplicantDetailAction(applicationId);
      if (!res.ok || !res.data) {
        setDrawerError(res.message ?? "Could not load applicant.");
        setDetail(null);
        return;
      }
      setDetail(res.data);
    } finally {
      setDrawerLoading(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !noteText.trim()) return;
    setSavingNote(true);
    try {
      const res = await addApplicantNoteAction({
        applicationId: detail.id,
        note: noteText.trim(),
      });
      if (!res.ok) {
        window.alert(res.message ?? "Could not add note.");
        return;
      }
      setNoteText("");
      await openDrawer(detail.id);
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!detail) return;
    const res = await deleteApplicantNoteAction(noteId);
    if (res.ok) {
      await openDrawer(detail.id);
    }
  }

  async function handleViewSignedResume() {
    if (!detail) return;
    setResumeBusy(true);
    try {
      const res = await getApplicantResumeUrlAction(detail.id);
      if (!res.ok || !res.signedUrl) {
        window.alert(res.message ?? "Resume unavailable.");
        return;
      }
      setSignedResumeLink(res.signedUrl);
      window.open(res.signedUrl, "_blank", "noopener,noreferrer");
    } finally {
      setResumeBusy(false);
    }
  }

  return (
    <>
      {selectedIds.length > 0 && (
        <div className="border-primary/40 bg-secondary flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
          <span className="text-brand-navy dark:text-foreground text-sm font-semibold">
            {selectedIds.length} applicant(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {view === "active" ? (
              <>
                <select
                  aria-label="Bulk status"
                  value={bulkStatus}
                  onChange={(e) =>
                    setBulkStatus(e.target.value as ApplicationStatus)
                  }
                  className="border-input bg-background h-9 rounded-md border px-2.5 text-sm capitalize"
                >
                  {APPLICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  disabled={bulkSaving}
                  onClick={() => handleStatusChange(selectedIds, bulkStatus)}
                >
                  {bulkSaving ? "Updating..." : "Apply Bulk Status"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={bulkSaving}
                  onClick={() => void handleMoveToTrash(selectedIds)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Move to Trash
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={bulkSaving}
                  onClick={() => void handleRestore(selectedIds)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore Selected
                </Button>
                {canPermanentDelete && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={bulkSaving}
                    onClick={() => void handlePermanentDelete(selectedIds)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete Forever
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <div className="mb-3">
        <MultiSortBar
          options={APPLICANT_SORT_OPTIONS}
          criteria={sortCriteria}
          onChange={setSortCriteria}
          label="Sort applicants"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-border text-muted-foreground border-b text-xs">
            <tr>
              <th className="w-10 py-3 pr-3">
                <input
                  type="checkbox"
                  aria-label="Select all applicants"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="border-input h-4 w-4 rounded"
                />
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("full_name", "asc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by candidate (Shift+click to stack)"
                >
                  Candidate{renderSortIndicator("full_name")}
                </button>
              </th>
              <th className="px-4 py-3 font-bold">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleHeaderSort("job", "asc", e)}
                    className="hover:text-foreground inline-flex items-center"
                    title="Sort by job title (Shift+click to stack)"
                  >
                    Job{renderSortIndicator("job")}
                  </button>
                  <span>/</span>
                  <button
                    type="button"
                    onClick={(e) => handleHeaderSort("domain", "asc", e)}
                    className="hover:text-foreground inline-flex items-center"
                    title="Sort by domain (Shift+click to stack)"
                  >
                    Domain{renderSortIndicator("domain")}
                  </button>
                </div>
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) =>
                    handleHeaderSort("experience_years", "desc", e)
                  }
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by experience (Shift+click to stack)"
                >
                  Exp{renderSortIndicator("experience_years")}
                </button>
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("status", "asc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by status (Shift+click to stack)"
                >
                  Status{renderSortIndicator("status")}
                </button>
              </th>
              <th className="px-4 py-3 font-bold">
                <button
                  type="button"
                  onClick={(e) => handleHeaderSort("created_at", "desc", e)}
                  className="hover:text-foreground inline-flex items-center"
                  title="Sort by applied date (Shift+click to stack)"
                >
                  Applied{renderSortIndicator("created_at")}
                </button>
              </th>
              <th className="py-3 pl-4 font-bold">Details</th>
            </tr>
          </thead>
          <tbody className="divide-border/70 divide-y">
            {sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="text-muted-foreground py-12 text-center"
                >
                  No applicants match your filters.
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => (
                <tr key={row.id} className="hover:bg-secondary/40">
                  <td className="py-3.5 pr-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.full_name}`}
                      checked={selectedIds.includes(row.id)}
                      onChange={() => toggleSelectOne(row.id)}
                      className="border-input h-4 w-4 rounded"
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => void openDrawer(row.id)}
                      className="hover:text-primary text-left font-medium hover:underline"
                    >
                      {row.full_name}
                    </button>
                    <p className="text-muted-foreground text-xs">
                      {row.email} · {row.phone}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium">{row.job?.title ?? "—"}</p>
                    <p className="text-muted-foreground text-xs">
                      {row.domain?.name ?? "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    {row.experience_years} yrs
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      aria-label={`Change status for ${row.full_name}`}
                      value={row.status}
                      onChange={(e) =>
                        void handleStatusChange(
                          [row.id],
                          e.target.value as ApplicationStatus
                        )
                      }
                      className="border-input bg-background h-8 rounded-md border px-2 text-xs font-medium capitalize"
                    >
                      {APPLICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="text-muted-foreground px-4 py-3.5 text-xs">
                    {new Date(row.created_at).toLocaleDateString("en-IN")}
                  </td>
                  <td className="py-3.5 pl-4">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void openDrawer(row.id)}
                      >
                        Review
                      </Button>
                      {view === "active" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={bulkSaving}
                          aria-label={`Move ${row.full_name} to trash`}
                          title="Move to trash"
                          onClick={() => void handleMoveToTrash([row.id])}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={bulkSaving}
                            onClick={() => void handleRestore([row.id])}
                          >
                            <RotateCcw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Restore
                          </Button>
                          {canPermanentDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={bulkSaving}
                              className="text-destructive hover:text-destructive"
                              aria-label={`Delete ${row.full_name} forever`}
                              onClick={() =>
                                void handlePermanentDelete([row.id])
                              }
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Slide-over Applicant Detail Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          role="dialog"
          aria-modal="true"
          aria-label="Applicant details"
        >
          <div className="border-border bg-card flex h-full w-full max-w-xl flex-col overflow-y-auto border-l p-6 shadow-2xl">
            <div className="border-border flex items-center justify-between border-b pb-4">
              <div>
                <h2 className="text-lg font-bold">
                  {detail?.full_name ?? "Applicant Details"}
                </h2>
                {detail?.job && (
                  <p className="text-muted-foreground text-xs">
                    Applied for {detail.job.title}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {detail && view === "active" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={bulkSaving}
                    onClick={() => void handleMoveToTrash([detail.id])}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Move to Trash
                  </Button>
                )}
                {detail && view === "trash" && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={bulkSaving}
                      onClick={() => void handleRestore([detail.id])}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Restore
                    </Button>
                    {canPermanentDelete && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={bulkSaving}
                        onClick={() => void handlePermanentDelete([detail.id])}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete Forever
                      </Button>
                    )}
                  </>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close drawer"
                  onClick={() => setDrawerOpen(false)}
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {drawerLoading ? (
              <div className="flex flex-1 items-center justify-center py-12">
                <Loader2 className="text-primary h-6 w-6 animate-spin" />
              </div>
            ) : drawerError || !detail ? (
              <p className="text-destructive py-8 text-sm">
                {drawerError ?? "Applicant not found."}
              </p>
            ) : (
              <div className="mt-5 space-y-6">
                {/* Status + Snapshot Info */}
                <div className="border-border bg-muted/30 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
                  <div>
                    <p className="text-muted-foreground text-xs">
                      Pipeline Stage
                    </p>
                    <Badge className="mt-1 capitalize">{detail.status}</Badge>
                  </div>
                  <select
                    aria-label="Update applicant status"
                    value={detail.status}
                    onChange={(e) =>
                      void handleStatusChange(
                        [detail.id],
                        e.target.value as ApplicationStatus
                      )
                    }
                    className="border-input bg-background h-10 rounded-md border px-3 text-sm font-medium capitalize"
                  >
                    {APPLICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground text-xs">Email</dt>
                    <dd className="font-medium break-all">{detail.email}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Phone</dt>
                    <dd className="font-medium">{detail.phone}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Domain</dt>
                    <dd className="font-medium">
                      {detail.domain?.name ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      Experience
                    </dt>
                    <dd className="font-medium">
                      {detail.experience_years} years
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      Qualification
                    </dt>
                    <dd className="font-medium">{detail.qualification}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      Expected Salary
                    </dt>
                    <dd className="font-medium">
                      {detail.expected_salary !== null
                        ? `${detail.salary_currency} ${detail.expected_salary.toLocaleString("en-IN")} / ${detail.salary_period}`
                        : "Not specified"}
                    </dd>
                  </div>
                </dl>

                {detail.additional_remarks && (
                  <div className="border-border bg-muted/20 rounded-xl border p-3.5 text-sm">
                    <p className="text-muted-foreground mb-1 text-xs font-medium">
                      Candidate Remarks
                    </p>
                    <p className="text-foreground whitespace-pre-wrap">
                      {detail.additional_remarks}
                    </p>
                  </div>
                )}

                {/* Resume 60-second signed URL access */}
                <div className="border-border rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <FileText
                        className="text-primary h-5 w-5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-semibold">
                          Candidate Resume
                        </p>
                        <p className="text-muted-foreground text-xs">
                          60-second signed link (audit logged)
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={resumeBusy || !detail.resume_path}
                        onClick={handleViewSignedResume}
                      >
                        <ExternalLink
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {resumeBusy ? "Generating..." : "Signed URL (60s)"}
                      </Button>

                      {detail.resume_path && (
                        <a href={`/api/admin/resumes/${detail.id}`}>
                          <Button type="button" variant="outline" size="sm">
                            <Download
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Download
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                  {signedResumeLink && (
                    <p className="text-muted-foreground mt-2 text-xs">
                      Signed URL issued (valid for 60 seconds).
                    </p>
                  )}
                </div>

                {/* Internal Staff Notes */}
                <div className="border-border space-y-3 border-t pt-4">
                  <h3 className="text-sm font-bold">Internal Notes</h3>
                  <form onSubmit={handleAddNote} className="space-y-2">
                    <textarea
                      rows={3}
                      required
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add interview feedback or screening notes..."
                      className="border-input bg-background w-full rounded-md border p-2.5 text-sm"
                    />
                    <Button type="submit" size="sm" disabled={savingNote}>
                      <MessageSquarePlus
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                      {savingNote ? "Saving note..." : "Add Note"}
                    </Button>
                  </form>

                  <div className="space-y-2.5 pt-2">
                    {detail.notes.length === 0 ? (
                      <p className="text-muted-foreground text-xs">
                        No internal notes added yet.
                      </p>
                    ) : (
                      detail.notes.map((n) => (
                        <div
                          key={n.id}
                          className="border-border bg-muted/20 rounded-lg border p-3 text-sm"
                        >
                          <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold uppercase">
                              {n.staffRole ?? "staff"} •{" "}
                              {new Date(n.created_at).toLocaleString("en-IN")}
                            </span>
                            <button
                              type="button"
                              aria-label="Delete note"
                              onClick={() => void handleDeleteNote(n.id)}
                              className="text-destructive hover:underline"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                          <p className="mt-1.5 whitespace-pre-line">{n.note}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
