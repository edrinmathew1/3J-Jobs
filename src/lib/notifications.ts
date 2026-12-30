import "server-only";
import { after } from "next/server";
import { sendWebPushToUsers } from "@/lib/push";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  ApplicationStatus,
  NotificationType,
} from "@/lib/supabase/database.types";

const CONTACT_EMAIL = "careers@3jinfotechsolutions.com";

const STATUS_COPY: Record<
  ApplicationStatus,
  { title: string; buildMessage: (jobTitle: string) => string }
> = {
  new: {
    title: "Application Received",
    buildMessage: (jobTitle) =>
      `Your application for ${jobTitle} has been received and is in queue for review.`,
  },
  reviewed: {
    title: "Application Reviewed",
    buildMessage: (jobTitle) =>
      `Our recruitment team has reviewed your application for ${jobTitle}.`,
  },
  shortlisted: {
    title: "Shortlisted",
    buildMessage: (jobTitle) =>
      `Great news — you have been shortlisted for ${jobTitle}.`,
  },
  interview: {
    title: "Interview Stage",
    buildMessage: (jobTitle) =>
      `Your application for ${jobTitle} has moved to the Interview stage.`,
  },
  offered: {
    title: "Offer Extended",
    buildMessage: (jobTitle) =>
      `An offer stage update has been posted for your ${jobTitle} application.`,
  },
  hired: {
    title: "Hired — Welcome to 3J Infotech!",
    buildMessage: (jobTitle) =>
      `Congratulations! Your application status for ${jobTitle} is now Hired.`,
  },
  rejected: {
    title: "Application Update",
    buildMessage: (jobTitle) =>
      `Thank you for applying for ${jobTitle}. Your application was not selected to move forward at this time.`,
  },
};

export function buildStatusNotificationPayload(params: {
  userId: string;
  applicationId: string;
  status: ApplicationStatus;
  jobTitle: string;
  isInitialSubmission?: boolean;
}) {
  const cleanTitle = params.jobTitle.trim() || "your role";
  const copy = STATUS_COPY[params.status];
  const type: NotificationType = params.isInitialSubmission
    ? "application_submitted"
    : "status_changed";

  return {
    user_id: params.userId,
    application_id: params.applicationId,
    type,
    title: copy.title,
    message: copy.buildMessage(cleanTitle),
    href: "/my-applications",
  };
}

export function buildRemovedNotificationPayload(params: {
  userId: string;
  applicationId: string;
  jobTitle?: string | null;
}) {
  const roleNote = params.jobTitle?.trim()
    ? ` for ${params.jobTitle.trim()}`
    : "";
  return {
    user_id: params.userId,
    application_id: params.applicationId,
    type: "application_removed" as const,
    title: "Application Removed",
    message: `Your application${roleNote} has been removed, for any queries please contact us at ${CONTACT_EMAIL}.`,
    href: "/contact",
  };
}

/** Notify affected registered candidates across application status updates or removals. */
export async function notifyApplicationsChange(params: {
  applicationIds: string[];
  kind: "status" | "removed";
  status?: ApplicationStatus;
}): Promise<void> {
  if (params.applicationIds.length === 0) return;

  try {
    const admin = createSupabaseAdminClient();
    const { data: apps } = await admin
      .from("applications")
      .select("id, user_id, status, job:jobs(title)")
      .in("id", params.applicationIds);

    const rows = (apps ?? []) as unknown as Array<{
      id: string;
      user_id: string | null;
      status: ApplicationStatus;
      job: { title: string } | null;
    }>;

    const payloads = rows
      .filter((r): r is typeof r & { user_id: string } => Boolean(r.user_id))
      .map((r) => {
        const jobTitle = r.job?.title ?? "3J Infotech Role";
        if (params.kind === "removed") {
          return buildRemovedNotificationPayload({
            userId: r.user_id,
            applicationId: r.id,
            jobTitle,
          });
        }
        return buildStatusNotificationPayload({
          userId: r.user_id,
          applicationId: r.id,
          status: params.status ?? r.status,
          jobTitle,
        });
      });

    if (payloads.length > 0) {
      const { data: inserted } = await admin
        .from("notifications")
        .insert(payloads)
        .select("id, user_id, title, message, href");
      await sendWebPushToUsers(inserted ?? payloads);
    }
  } catch {
    // Non-blocking: never fail primary CRM mutations on notification delivery errors.
  }
}

export function notifyApplicationsChangeDeferred(params: {
  applicationIds: string[];
  kind: "status" | "removed";
  status?: ApplicationStatus;
}): void {
  try {
    after(async () => {
      await notifyApplicationsChange(params);
    });
  } catch {
    void notifyApplicationsChange(params);
  }
}

export async function insertSingleCandidateNotification(payload: {
  user_id: string;
  application_id: string;
  type: NotificationType;
  title: string;
  message: string;
  href?: string;
}): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    const record = {
      user_id: payload.user_id,
      application_id: payload.application_id,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      href: payload.href ?? "/my-applications",
    };
    const { data: inserted } = await admin
      .from("notifications")
      .insert(record)
      .select("id, user_id, title, message, href")
      .maybeSingle();
    await sendWebPushToUsers(inserted ? [inserted] : [record]);
  } catch {
    // Ignore safely in unit tests or missing notification table.
  }
}
