import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { DashboardPage, getDashboardData } from "@/modules/dashboard";

export const metadata: Metadata = {
  title: "Overview · TRUVO Workspace",
};

export default async function DashboardRoutePage() {
  const ctx = await getWorkspaceContext();
  if (ctx.role === "client") {
    redirect("/portal");
  }

  const data = await getDashboardData(ctx);
  return <DashboardPage initialData={data} />;
}
