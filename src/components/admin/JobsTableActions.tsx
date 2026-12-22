"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Edit, Globe, Lock, Trash2 } from "lucide-react";
import {
  deleteJobAction,
  duplicateJobAction,
  setJobStatusAction,
} from "@/actions/crm-jobs";
import { Button } from "@/components/ui/button";
import type { JobStatus } from "@/lib/supabase/database.types";

interface JobsTableActionsProps {
  jobId: string;
  status: JobStatus;
  canDelete: boolean;
}

export function JobsTableActions({
  jobId,
  status,
  canDelete,
}: JobsTableActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function runAction(
    fn: () => Promise<{ ok: boolean; message?: string }>
  ) {
    setBusy(true);
    try {
      const res = await fn();
      if (!res.ok && res.message) {
        window.alert(res.message);
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link href={`/admin/jobs/${jobId}`}>
        <Button variant="outline" size="sm" title="Edit job">
          <Edit className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
      </Link>

      {status === "published" ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => runAction(() => setJobStatusAction(jobId, "closed"))}
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Close
        </Button>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() =>
            runAction(() => setJobStatusAction(jobId, "published"))
          }
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          Publish
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={busy}
        title="Duplicate as draft"
        onClick={() => runAction(() => duplicateJobAction(jobId))}
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>

      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          title="Delete job"
          className="text-destructive hover:text-destructive"
          onClick={() => {
            if (window.confirm("Delete this job permanently?")) {
              void runAction(() => deleteJobAction(jobId));
            }
          }}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
