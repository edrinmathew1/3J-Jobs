import crypto from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const revalidatePayloadSchema = z.object({
  tags: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  paths: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(200)
        .refine((p) => p.startsWith("/"), "Path must start with /")
    )
    .max(20)
    .optional(),
});

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Authenticated on-demand cache revalidation endpoint for syncing job/domain
 * updates across deployments when REVALIDATE_SECRET is configured.
 */
export async function POST(request: NextRequest) {
  const env = getServerEnv();
  if (!env.REVALIDATE_SECRET) {
    return NextResponse.json(
      { error: "REVALIDATE_SECRET not configured" },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token || !constantTimeMatch(token, env.REVALIDATE_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = revalidatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid revalidation payload" },
      { status: 400 }
    );
  }

  const tags = parsed.data.tags ?? ["jobs", "domains"];
  const paths = parsed.data.paths ?? ["/", "/jobs", "/admin", "/admin/jobs"];

  for (const tag of tags) {
    revalidateTag(tag);
  }
  for (const path of paths) {
    revalidatePath(path);
  }

  return NextResponse.json(
    { ok: true, revalidatedTags: tags, revalidatedPaths: paths },
    { status: 200 }
  );
}
