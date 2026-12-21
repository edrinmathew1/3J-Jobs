import { NextResponse, type NextRequest } from "next/server";
import { recordAuditLog } from "@/lib/security/audit";
import { getResumeExtension } from "@/lib/security/resume";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ applicationId: string }> }
) {
  const { applicationId } = await context.params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: staffRow } = await supabase
    .from("staff")
    .select("id, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!staffRow || !staffRow.is_active) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (staffRow.role === "admin" || staffRow.role === "super_admin") {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      return NextResponse.json({ error: "2FA required" }, { status: 403 });
    }
  }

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
    actorId: user.id,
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
      "Cache-Control": "no-store",
    },
  });
}
