"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Kanban, List, Plus, Search } from "lucide-react";
import {
  searchPipeline,
  updateApplicantsStatusAction,
} from "@/actions/crm-applicants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  AnalyticsApplicationRow,
  DashboardAnalytics,
  TrendPoint,
  PipelinePreview,
} from "@/lib/admin/analytics";
import type { ApplicationStatus } from "@/lib/supabase/database.types";
import { APPLICATION_STATUSES } from "@/lib/validation/crm";
import { cn } from "@/lib/utils";

interface DashboardChartsAndBoardProps {
  analytics: DashboardAnalytics;
  initialApplications: AnalyticsApplicationRow[];
  counts: PipelinePreview["counts"];
  dateQuery?: string;
}

function ApplicationTrendSvg({
  points,
  peak,
}: {
  points: TrendPoint[];
  peak: TrendPoint | null;
}) {
  const width = 520;
  const height = 185;
  const padX = 24;
  const padTop = 26;
  const padBottom = 28;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const maxCount = Math.max(...points.map((p) => p.count), 1);

  const coords = points.map((p, idx) => {
    const x =
      points.length <= 1
        ? padX + plotW / 2
        : padX + (idx / (points.length - 1)) * plotW;
    const y = padTop + plotH - (p.count / maxCount) * plotH;
    return { ...p, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1]!.x.toFixed(1)} ${(
          padTop + plotH
        ).toFixed(
          1
        )} L ${coords[0]!.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const highlight =
    coords.find(
      (c) => peak && c.label === peak.label && c.count === peak.count
    ) ?? coords[coords.length - 1];

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-48 w-full overflow-visible"
        role="img"
        aria-label="Applications trend chart"
      >
        <defs>
          <linearGradient id="crmTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal baseline grid */}
        {[0, 0.5, 1].map((ratio) => {
          const gy = padTop + plotH * ratio;
          return (
            <line
              key={ratio}
              x1={padX}
              y1={gy}
              x2={width - padX}
              y2={gy}
              stroke="currentColor"
              className="text-border"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#crmTrendGrad)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c) => (
          <g key={c.label}>
            <circle
              cx={c.x}
              cy={c.y}
              r={highlight && c.label === highlight.label ? 4.5 : 3}
              fill={
                highlight && c.label === highlight.label ? "#2563eb" : "#ffffff"
              }
              stroke="#2563eb"
              strokeWidth="2"
            />
            <text
              x={c.x}
              y={height - 6}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {c.label}
            </text>
          </g>
        ))}

        {highlight && (
          <g>
            <rect
              x={Math.min(Math.max(highlight.x - 26, 4), width - 56)}
              y={Math.max(highlight.y - 26, 2)}
              width="52"
              height="18"
              rx="4"
              fill="#2563eb"
            />
            <text
              x={Math.min(Math.max(highlight.x, 30), width - 30)}
              y={Math.max(highlight.y - 14, 14)}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="10"
              fontWeight="600"
            >
              {highlight.count} apps
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

const BOARD_STAGES: Array<{
  key: ApplicationStatus;
  label: string;
  pillClass: string;
}> = [
  {
    key: "new",
    label: "New",
    pillClass: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  },
  {
    key: "reviewed",
    label: "Reviewed",
    pillClass: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  },
  {
    key: "shortlisted",
    label: "Shortlisted",
    pillClass:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200",
  },
  {
    key: "interview",
    label: "Interview",
    pillClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  },
  {
    key: "offered",
    label: "Offered",
    pillClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  },
  {
    key: "hired",
    label: "Hired",
    pillClass:
      "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
  },
  {
    key: "rejected",
    label: "Rejected",
    pillClass: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  },
];

export function DashboardChartsAndBoard({
  analytics,
  initialApplications,
  counts,
  dateQuery = "",
}: DashboardChartsAndBoardProps) {
  const router = useRouter();
  const [applications, setApplications] =
    useState<AnalyticsApplicationRow[]>(initialApplications);

  useEffect(() => {
    setApplications(initialApplications);
  }, [initialApplications]);
  const [activityTab, setActivityTab] = useState<"all" | "new" | "shortlisted">(
    "all"
  );
  const [pipelineView, setPipelineView] = useState<"board" | "list" | "jobs">(
    "board"
  );
  const [boardSearch, setBoardSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const activityRows = useMemo(() => {
    let list = applications;
    if (activityTab === "new") {
      list = applications.filter((a) => a.status === "new");
    } else if (activityTab === "shortlisted") {
      list = applications.filter((a) =>
        ["shortlisted", "interview", "offered", "hired"].includes(a.status)
      );
    }
    return list.slice(0, 6);
  }, [applications, activityTab]);

  const [preview, setPreview] = useState<PipelinePreview | null>(null);
  const [searchState, setSearchState] = useState("");
  const term = boardSearch.trim();
  useEffect(() => {
    setPreview(null);
    setSearchState(term ? "Searching…" : "");
    if (!term) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchPipeline(term)
        .then((data) => {
          if (!cancelled) {
            setPreview(data);
            setSearchState("");
          }
        })
        .catch(() => {
          if (!cancelled) setSearchState("Search failed. Please retry.");
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, initialApplications]);
  const filteredBoardApps = term ? (preview?.rows ?? []) : applications;
  const totals = term ? (preview?.counts ?? {}) : counts;
  const allHref = "/admin/applicants?q=" + encodeURIComponent(term);

  async function handleQuickStageMove(
    appId: string,
    nextStatus: ApplicationStatus
  ) {
    const prev = applications;
    setApplications((curr) =>
      curr.map((item) =>
        item.id === appId ? { ...item, status: nextStatus } : item
      )
    );
    setUpdatingId(appId);
    try {
      const res = await updateApplicantsStatusAction({
        applicationIds: [appId],
        status: nextStatus,
      });
      if (!res.ok) {
        setApplications(prev);
        window.alert(res.message ?? "Failed to update stage.");
        return;
      }
      router.refresh();
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Middle Analytics Grid: Trend Chart + Recent Applicants Activity */}
      <div className="border-border grid gap-8 border-b pb-8 lg:grid-cols-12">
        {/* Left: Application Volume & Apply Rate Chart */}
        <section
          aria-labelledby="trend-heading"
          className="space-y-4 lg:col-span-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2
                id="trend-heading"
                className="text-foreground text-sm font-bold"
              >
                Application Trend
              </h2>
              <p className="text-foreground mt-1 text-3xl font-semibold tracking-tight">
                {analytics.shortlistRatePct}%
              </p>
              <p className="text-muted-foreground mt-0.5 text-xs">
                {analytics.shortlistDeltaPct !== null ? (
                  <span
                    className={cn(
                      "font-medium",
                      analytics.shortlistDeltaPct >= 0
                        ? "text-emerald-600"
                        : "text-rose-600"
                    )}
                  >
                    {analytics.shortlistDeltaPct >= 0 ? "▲" : "▼"}{" "}
                    {Math.abs(analytics.shortlistDeltaPct)}% vs prev period
                  </span>
                ) : (
                  <span>Shortlist conversion rate</span>
                )}{" "}
                · {analytics.applyRatePerJob} apps / open job
              </p>
            </div>

            <Link
              href="/admin/applicants"
              className="text-primary text-xs font-medium hover:underline"
            >
              Details →
            </Link>
          </div>

          <ApplicationTrendSvg
            points={analytics.trend}
            peak={analytics.peakPoint}
          />
        </section>

        {/* Right: Recent Applicants Table with Quick Filter Tabs */}
        <section
          aria-labelledby="activity-heading"
          className="space-y-3 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="activity-heading"
              className="text-foreground text-sm font-bold"
            >
              Recent Applicants
            </h2>

            <div
              role="tablist"
              aria-label="Filter recent applicants"
              className="border-border bg-muted/40 inline-flex rounded-md border p-0.5 text-xs"
            >
              {(
                [
                  { id: "all", label: "All" },
                  { id: "new", label: "New" },
                  { id: "shortlisted", label: "Advanced" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activityTab === tab.id}
                  onClick={() => setActivityTab(tab.id)}
                  className={cn(
                    "rounded px-2.5 py-1 font-medium transition-colors",
                    activityTab === tab.id
                      ? "text-primary dark:bg-card bg-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-border text-muted-foreground border-b text-xs">
                <tr>
                  <th className="py-2.5 pr-3 font-bold">Candidate</th>
                  <th className="px-3 py-2.5 font-bold">Status</th>
                  <th className="px-3 py-2.5 font-bold">Exp</th>
                  <th className="py-2.5 pl-3 text-right font-bold">Applied</th>
                </tr>
              </thead>
              <tbody className="divide-border/70 divide-y">
                {activityRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="text-muted-foreground py-8 text-center text-xs"
                    >
                      No applicants in this filter yet.
                    </td>
                  </tr>
                ) : (
                  activityRows.map((app) => (
                    <tr key={app.id} className="hover:bg-secondary/40">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/admin/applicants?q=${encodeURIComponent(app.email)}`}
                          className="text-foreground hover:text-primary font-medium hover:underline"
                        >
                          {app.full_name}
                        </Link>
                        <p className="text-muted-foreground text-xs">
                          {app.job?.title ?? "Role"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant="secondary" className="capitalize">
                          {app.status}
                        </Badge>
                      </td>
                      <td className="text-muted-foreground px-3 py-2.5 text-xs">
                        {app.experience_years} yrs
                      </td>
                      <td className="text-muted-foreground py-2.5 pl-3 text-right text-xs">
                        {new Date(app.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Bottom Hiring Pipeline Workspace: Board (Kanban) | List | By Job */}
      <section
        aria-labelledby="pipeline-workspace-heading"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="pipeline-workspace-heading"
              className="text-foreground text-base font-bold"
            >
              Hiring Pipeline
            </h2>
            <p className="text-muted-foreground text-xs">
              Move applicants across stages or switch between Board, List, and
              Job views.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/jobs/new">
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Post Job
              </Button>
            </Link>
          </div>
        </div>

        {/* View Switcher + Search */}
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-y py-2.5">
          <div
            role="tablist"
            aria-label="Pipeline view mode"
            className="inline-flex items-center gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pipelineView === "board"}
              onClick={() => setPipelineView("board")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                pipelineView === "board"
                  ? "bg-secondary text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
              Board
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pipelineView === "list"}
              onClick={() => setPipelineView("list")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                pipelineView === "list"
                  ? "bg-secondary text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              List
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pipelineView === "jobs"}
              onClick={() => setPipelineView("jobs")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                pipelineView === "jobs"
                  ? "bg-secondary text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
              Jobs ({analytics.appsPerJob.length})
            </button>
          </div>

          {pipelineView !== "jobs" && (
            <div className="relative w-full sm:w-64">
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                maxLength={300}
                value={boardSearch}
                onChange={(e) => setBoardSearch(e.target.value)}
                placeholder="Search pipeline..."
                aria-label="Search pipeline applicants"
                className="border-input bg-background h-8 w-full rounded-md border pr-3 pl-8 text-xs"
              />
            </div>
          )}
        </div>

        {/* View 1: Kanban Board */}
        {pipelineView !== "jobs" && (
          <div className="text-muted-foreground flex items-center justify-between text-xs">
            <span role="status">
              {searchState || "Latest matches · All dates"}
            </span>
            <Link href={allHref} className="text-primary underline">
              View all matches
            </Link>
          </div>
        )}
        {pipelineView === "board" && (
          <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-4 xl:grid-cols-7">
            {BOARD_STAGES.map((stage) => {
              const items = filteredBoardApps.filter(
                (a) => a.status === stage.key
              );
              return (
                <div
                  key={stage.key}
                  className="bg-brand-ice/70 dark:bg-muted/30 min-w-[200px] rounded-lg p-3 md:min-w-0"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-foreground text-xs font-semibold">
                      {stage.label}
                    </span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[11px] font-semibold",
                        stage.pillClass
                      )}
                    >
                      {totals[stage.key] ?? 0}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {items.length === 0 ? (
                      <p className="text-muted-foreground py-4 text-center text-[11px]">
                        Empty
                      </p>
                    ) : (
                      items.slice(0, 8).map((app) => (
                        <div
                          key={app.id}
                          className="border-border bg-background space-y-2 rounded-md border p-2.5 text-xs"
                        >
                          <div>
                            <Link
                              href={`/admin/applicants?q=${encodeURIComponent(app.email)}`}
                              className="text-foreground hover:text-primary block truncate font-semibold hover:underline"
                            >
                              {app.full_name}
                            </Link>
                            <p className="text-muted-foreground truncate text-[11px]">
                              {app.job?.title ?? "Role"}
                            </p>
                          </div>

                          <div className="text-muted-foreground flex items-center justify-between gap-1 text-[11px]">
                            <span>{app.experience_years}y exp</span>
                            <select
                              aria-label={`Move ${app.full_name} to stage`}
                              disabled={updatingId === app.id}
                              value={app.status}
                              onChange={(e) =>
                                void handleQuickStageMove(
                                  app.id,
                                  e.target.value as ApplicationStatus
                                )
                              }
                              className="border-input bg-background h-6 rounded border px-1 text-[11px] capitalize"
                            >
                              {APPLICATION_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* View 2: Compact Pipeline List */}
        {pipelineView === "list" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-border text-muted-foreground border-b text-xs">
                <tr>
                  <th className="py-2.5 pr-4 font-bold">Applicant</th>
                  <th className="px-4 py-2.5 font-bold">Role / Domain</th>
                  <th className="px-4 py-2.5 font-bold">Qualification</th>
                  <th className="px-4 py-2.5 font-bold">Stage</th>
                  <th className="py-2.5 pl-4 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-border/70 divide-y">
                {filteredBoardApps.slice(0, 15).map((app) => (
                  <tr key={app.id} className="hover:bg-secondary/40">
                    <td className="py-3 pr-4">
                      <p className="font-medium">{app.full_name}</p>
                      <p className="text-muted-foreground text-xs">
                        {app.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-foreground font-medium">
                        {app.job?.title ?? "—"}
                      </p>
                      <p className="text-muted-foreground">
                        {app.domain?.name ?? "—"}
                      </p>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs">
                      {app.qualification} · {app.experience_years} yrs
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Stage for ${app.full_name}`}
                        value={app.status}
                        onChange={(e) =>
                          void handleQuickStageMove(
                            app.id,
                            e.target.value as ApplicationStatus
                          )
                        }
                        className="border-input bg-background h-8 rounded-md border px-2 text-xs capitalize"
                      >
                        {APPLICATION_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <Link
                        href={`/admin/applicants?q=${encodeURIComponent(app.email)}`}
                        className="text-primary text-xs font-medium hover:underline"
                      >
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* View 3: Job Listings Summary */}
        {pipelineView === "jobs" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-border text-muted-foreground border-b text-xs">
                <tr>
                  <th className="py-2.5 pr-4 font-bold">Job Title</th>
                  <th className="px-4 py-2.5 font-bold">Status</th>
                  <th className="px-4 py-2.5 font-bold">Openings</th>
                  <th className="px-4 py-2.5 font-bold">Applicants</th>
                  <th className="py-2.5 pl-4 text-right font-bold">Closing</th>
                </tr>
              </thead>
              <tbody className="divide-border/70 divide-y">
                {analytics.appsPerJob.map((job) => (
                  <tr key={job.id} className="hover:bg-secondary/40">
                    <td className="py-3 pr-4">
                      <Link
                        href={`/admin/jobs/${job.id}`}
                        className="hover:text-primary font-medium hover:underline"
                      >
                        {job.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="capitalize">
                        {job.status}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs">
                      {job.openings}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/applicants?jobId=${job.id}&${dateQuery}`}
                        className="text-primary text-xs font-semibold hover:underline"
                      >
                        {job.applicantCount}
                      </Link>
                    </td>
                    <td className="text-muted-foreground py-3 pl-4 text-right text-xs">
                      {job.closing_date ?? "Open"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
