import Link from "next/link";
import { hasOrganizationWideOwnerAccess } from "@/lib/rbac/organization-visibility";
import type { Metadata } from "next";
import {
  getWorkspaceContext,
  requireInternalAccess,
} from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { MyWorkView, getMyWorkTasks } from "@/modules/my-work";

export const metadata: Metadata = {
  title: "My Work · TRUVO Workspace",
};

export default async function MyWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  const owner = hasOrganizationWideOwnerAccess(ctx);
  const personal = (await searchParams).scope === "personal";
  const tasks = await getMyWorkTasks(ctx, personal);

  return (
    <div className="space-y-6">
      <PageHeading
        title="My Work"
        description={
          owner && !personal
            ? "All organization tasks and assignments. Checklist progress reflects every assignee."
            : "Open your assigned tasks, track progress, and complete your work."
        }
        action={
          owner ? (
            <Link
              href={personal ? "/my-work" : "/my-work?scope=personal"}
              className="text-sm text-brand-ink dark:text-brand"
            >
              {personal ? "All organization assignments" : "My assignments"}
            </Link>
          ) : undefined
        }
      />
      <MyWorkView
        key={personal ? "personal" : "organization"}
        initialTasks={tasks}
        readOnly={owner && !personal}
      />
    </div>
  );
}
