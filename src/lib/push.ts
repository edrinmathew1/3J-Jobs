import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { getServerEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface PushNotificationInput {
  id?: string;
  user_id: string;
  title: string;
  message: string;
  href: string;
}

function configureVapid(): boolean {
  const env = getServerEnv();
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT || "mailto:careers@3jinfotechsolutions.com";

  if (!publicKey || !privateKey) {
    return false;
  }

  setVapidDetails(subject, publicKey, privateKey);
  return true;
}

/**
 * Send background Web Push notifications (Android Chrome, iOS Home Screen PWA, Desktop)
 * to all registered devices belonging to the notified candidate user IDs.
 * Automatically removes expired (404/410) push endpoints.
 */
export async function sendWebPushToUsers(
  notifications: PushNotificationInput[]
): Promise<void> {
  if (notifications.length === 0) return;
  if (!configureVapid()) return;

  const uniqueUserIds = Array.from(
    new Set(notifications.map((n) => n.user_id).filter(Boolean))
  );
  if (uniqueUserIds.length === 0) return;

  try {
    const admin = createSupabaseAdminClient();
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .in("user_id", uniqueUserIds);

    if (!subs || subs.length === 0) return;

    const subsByUser = new Map<string, typeof subs>();
    for (const sub of subs) {
      const list = subsByUser.get(sub.user_id) ?? [];
      list.push(sub);
      subsByUser.set(sub.user_id, list);
    }

    const expiredSubIds: string[] = [];
    const tasks: Array<Promise<void>> = [];

    for (const item of notifications) {
      const userSubs = subsByUser.get(item.user_id);
      if (!userSubs || userSubs.length === 0) continue;

      const payload = JSON.stringify({
        title: item.title,
        message: item.message,
        href: item.href || "/my-applications",
        tag: item.id || `3j-notif-${item.user_id}`,
      });

      for (const sub of userSubs) {
        tasks.push(
          sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload,
            { TTL: 86400 }
          )
            .then(() => undefined)
            .catch((err: unknown) => {
              const statusCode =
                typeof err === "object" &&
                err !== null &&
                "statusCode" in err &&
                typeof (err as { statusCode?: unknown }).statusCode === "number"
                  ? (err as { statusCode: number }).statusCode
                  : 0;
              if (statusCode === 404 || statusCode === 410) {
                expiredSubIds.push(sub.id);
              }
            })
        );
      }
    }

    await Promise.allSettled(tasks);

    if (expiredSubIds.length > 0) {
      await admin
        .from("push_subscriptions")
        .delete()
        .in("id", Array.from(new Set(expiredSubIds)));
    }
  } catch {
    // Non-blocking: push transport errors must never break application/CRM mutations.
  }
}
