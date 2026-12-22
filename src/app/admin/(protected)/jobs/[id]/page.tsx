import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { JobForm } from "@/components/admin/JobForm";
import { requireActiveStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Edit Job",
};

export const dynamic = "force-dynamic";

export default async function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireActiveStaff();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: job }, { data: domains }] = await Promise.all([
    supabase.from("jobs").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("domains")
      .select("id, name")
      .order("name", { ascending: true }),
  ]);

  if (!job) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <Link
        href="/admin/jobs"
        className="text-primary inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to jobs
      </Link>
      <JobForm domains={domains ?? []} initialJob={job} />
    </div>
  );
}
