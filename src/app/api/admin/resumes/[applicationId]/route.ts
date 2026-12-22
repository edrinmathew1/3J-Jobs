import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyActiveStaffApiRequest } from "@/lib/auth/staff";
import { recordAuditLog } from "@/lib/security/audit";
import { getResumeExtension } from "@/lib/security/resume";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ applicationId: string }> }
) {
  const { applicationId } = await context.params;
  if (!uuidSchema.safeParse(applicationId).success) {
    return NextResponse.json(
      { error: "Invalid application identifier" },
      { status: 400 }
    );
  }

  const auth = await verifyActiveStaffApiRequest();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createSupabaseServerClient();
  const { data: appRow } = await supabase
    .from("applications")
    .select("id, resume_path")
    .eq("id", applicationId)
    .maybeSingle();

  if (!appRow || !appRow.resume_path) {
    return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  }

  const admin = createSupabaseAdminClient();
  const { data: signedData, error: signedErr } = await admin.storage
    .from("resumes")
    .createSignedUrl(appRow.resume_path, 60);

  if (signedErr || !signedData?.signedUrl) {
    return NextResponse.json(
      { error: "Unable to create resume download URL" },
      { status: 500 }
    );
  }

  const upstream = await fetch(signedData.signedUrl, { cache: "no-store" });
  if (!upstream.ok) {
    return NextResponse.json(
      { error: "Unable to retrieve resume object" },
      { status: 502 }
    );
  }

  const ext = getResumeExtension(appRow.resume_path) ?? ".pdf";
  const contentType =
    ext === ".pdf"
      ? "application/pdf"
      : ext === ".doc"
        ? "application/msword"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  await recordAuditLog({
    actorId: auth.staff.userId,
    action: "resume_downloaded",
    entity: "applications",
    entityId: applicationId,
    metadata: { ttl_seconds: 60 },
  });

  const arrayBuffer = await upstream.arrayBuffer();
  return new NextResponse(arrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="applicant-resume-${applicationId.slice(0, 8)}${ext}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
