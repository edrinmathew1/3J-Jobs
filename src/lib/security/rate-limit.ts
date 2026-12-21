import { getServerEnv } from "@/lib/env";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryStore = new Map<string, MemoryBucket>();

/**
 * Sliding/fixed-window rate limiter. Uses Upstash Redis REST API when configured,
 * falling back to an in-process store for local development and tests.
 */
export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const { key, limit, windowSeconds } = params;
  const env = getServerEnv();

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const baseUrl = env.UPSTASH_REDIS_REST_URL.replace(/\/$/, "");
      const pipelineUrl = `${baseUrl}/pipeline`;
      const res = await fetch(pipelineUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, windowSeconds, "NX"],
          ["TTL", key],
        ]),
        cache: "no-store",
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data[0]?.result ?? 1);
        const ttl = Math.max(Number(data[2]?.result ?? windowSeconds), 1);
        return {
          allowed: count <= limit,
          remaining: Math.max(limit - count, 0),
          retryAfterSeconds: count <= limit ? 0 : ttl,
        };
      }
    } catch {
      // Fall through to in-memory limiter if Upstash is temporarily unreachable.
    }
  }

  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const current = memoryStore.get(key);

  if (!current || current.resetAt <= now) {
    memoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(limit - 1, 0),
      retryAfterSeconds: 0,
    };
  }

  current.count += 1;
  memoryStore.set(key, current);

  const retryAfterSeconds = Math.max(
    Math.ceil((current.resetAt - now) / 1000),
    1
  );
  return {
    allowed: current.count <= limit,
    remaining: Math.max(limit - current.count, 0),
    retryAfterSeconds: current.count <= limit ? 0 : retryAfterSeconds,
  };
}

export function resetMemoryRateLimiterForTests(): void {
  memoryStore.clear();
}
