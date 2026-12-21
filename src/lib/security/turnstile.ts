import { getServerEnv } from "@/lib/env";

const CLOUDFLARE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const CLOUDFLARE_TEST_SECRET = "1x0000000000000000000000000000000AA";

export interface TurnstileVerificationResult {
  success: boolean;
  error?: string;
}

/**
 * Verify a Cloudflare Turnstile response token server-side.
 * When TURNSTILE_SECRET_KEY is not configured in local development, passes cleanly.
 */
export async function verifyTurnstileToken(params: {
  token: string | null | undefined;
  remoteIp?: string;
  required?: boolean;
}): Promise<TurnstileVerificationResult> {
  const env = getServerEnv();
  const secret = env.TURNSTILE_SECRET_KEY;

  if (
    !secret ||
    (process.env.NODE_ENV !== "production" &&
      secret === CLOUDFLARE_TEST_SECRET &&
      !params.token)
  ) {
    if (
      process.env.NODE_ENV === "production" &&
      params.required !== false &&
      !secret
    ) {
      return { success: false, error: "Bot protection is not configured." };
    }
    return { success: true };
  }

  if (!params.token || params.token.trim().length === 0) {
    return { success: false, error: "Please complete the verification check." };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: params.token.trim(),
    });
    if (params.remoteIp) {
      body.set("remoteip", params.remoteIp);
    }

    const res = await fetch(CLOUDFLARE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        success: false,
        error: "Verification check failed. Please retry.",
      };
    }

    const json = (await res.json()) as { success?: boolean };
    if (!json.success) {
      return {
        success: false,
        error: "Verification check failed. Please retry.",
      };
    }
    return { success: true };
  } catch {
    return { success: false, error: "Verification service unreachable." };
  }
}
