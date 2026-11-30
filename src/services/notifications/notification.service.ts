"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/services/supabase/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";

export async function sendNotification(params: {
  organizationId: string;
  userId: string;
  title: string;
  body?: string | null;
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").insert({
    organization_id: params.organizationId,
    user_id: params.userId,
    title: params.title,
    body: params.body ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead() {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .is("read_at", null);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}
