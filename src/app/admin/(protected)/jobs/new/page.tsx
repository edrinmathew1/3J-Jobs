import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { JobForm } from "@/components/admin/JobForm";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "New Job",
};

export const dynamic = "force-dynamic";

export default async function NewJobPage() {
  await requireActiveStaff();
  const supabase = await createSupabaseServerClient();
  const { data: domains } = await supabase
    .from("domains")
    .select("id, name")
    .eq("is_active", true)
    .order("name", { ascending: true });

  return (
    <div className="space-y-4">
      <Link
        href="/admin/jobs"
        className="text-primary inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to jobs
      </Link>
      <JobForm domains={domains ?? []} />
    </div>
  );
}
