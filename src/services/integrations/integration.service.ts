import { createClient } from "@/services/supabase/server";

export async function listWorkspaceIntegrations(organizationId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("integrations")
    .select("*")
    .eq("organization_id", organizationId);
  return data ?? [];
}
