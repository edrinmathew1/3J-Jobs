"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireActiveStaff } from "@/lib/auth/staff";
import { recordAuditLog } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";
import { domainSchema } from "@/lib/validation/crm";

const uuidSchema = z.string().uuid();

export async function createDomainAction(input: unknown): Promise<{
  ok: boolean;
  message?: string;
  domain?: { id: string; name: string; slug: string };
}> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  const parsed = domainSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid domain details.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("domains")
    .insert({
      name: parsed.data.name,
      slug: parsed.data.slug,
      is_active: parsed.data.isActive,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      message:
        error?.code === "23505"
          ? "A domain with this name or slug already exists."
          : "Could not create domain.",
    };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "domain_created",
    entity: "domains",
    entityId: data.id,
    metadata: { slug: parsed.data.slug },
  });

  revalidateTag("domains");
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/admin/domains");
  revalidatePath("/admin/jobs");
  revalidatePath("/admin/jobs/new");
  return {
    ok: true,
    message: "Domain created.",
    domain: {
      id: data.id,
      name: parsed.data.name,
      slug: parsed.data.slug,
    },
  };
}

export async function toggleDomainActiveAction(
  domainId: string,
  isActive: boolean
): Promise<{ ok: boolean; message?: string }> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff();
  if (!uuidSchema.safeParse(domainId).success) {
    return { ok: false, message: "Invalid domain identifier." };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("domains")
    .update({ is_active: isActive })
    .eq("id", domainId);

  if (error) {
    return { ok: false, message: "Failed to update domain." };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "domain_toggled",
    entity: "domains",
    entityId: domainId,
    metadata: { is_active: isActive },
  });

  revalidateTag("domains");
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/admin/domains");
  return { ok: true };
}

export async function deleteDomainAction(
  domainId: string
): Promise<{ ok: boolean; message?: string }> {
  try {
    await assertSameOrigin();
  } catch {
    return { ok: false, message: "Invalid request origin." };
  }

  const staff = await requireActiveStaff({ minRole: "admin" });
  if (!uuidSchema.safeParse(domainId).success) {
    return { ok: false, message: "Invalid domain identifier." };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("domains").delete().eq("id", domainId);

  if (error) {
    return {
      ok: false,
      message:
        error.code === "23503"
          ? "Cannot delete a domain referenced by existing jobs or applications. Deactivate it instead."
          : "Failed to delete domain.",
    };
  }

  await recordAuditLog({
    actorId: staff.userId,
    action: "domain_deleted",
    entity: "domains",
    entityId: domainId,
  });

  revalidateTag("domains");
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/admin/domains");
  return { ok: true };
}
