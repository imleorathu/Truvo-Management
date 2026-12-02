import { readOrganizationRows } from "@/services/supabase/organization-read";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import {
  CalendarWorkspace,
  type UnifiedCalendarItem,
} from "@/components/calendar-workspace";
import { Plug } from "lucide-react";

export default async function CalendarPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "calendar.view");
  const supabase = await createClient();

  const [
    eventsRes,
    tasksRes,
    milestonesRes,
    contentRes,
    leaveRes,
    campaignsRes,
    clientsRes,
    projectsRes,
  ] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("calendar_events")
        .select("id, title, event_type, starts_at")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("tasks")
        .select("id, title, due_date")
        .eq("organization_id", ctx.organizationId)
        .not("due_date", "is", null),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("milestones")
        .select("id, title, due_date")
        .eq("organization_id", ctx.organizationId)
        .not("due_date", "is", null),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("content_items")
        .select("id, title, platform, publish_date")
        .eq("organization_id", ctx.organizationId)
        .not("publish_date", "is", null),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("leave_requests")
        .select("id, leave_type, start_date, status")
        .eq("organization_id", ctx.organizationId)
        .eq("status", "approved"),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("campaigns")
        .select("id, name, start_date")
        .eq("organization_id", ctx.organizationId)
        .not("start_date", "is", null),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("clients")
        .select("id, name")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("projects")
        .select("id, title")
        .eq("organization_id", ctx.organizationId),
    ),
  ]);

  const items: UnifiedCalendarItem[] = [
    ...(eventsRes.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      date: e.starts_at.slice(0, 10),
      type: e.event_type,
      source: "event" as const,
      deletable: true,
    })),
    ...(tasksRes.data ?? []).map((t) => ({
      id: t.id,
      title: `Task: ${t.title}`,
      date: t.due_date!,
      type: "deadline",
      source: "task" as const,
    })),
    ...(milestonesRes.data ?? []).map((m) => ({
      id: m.id,
      title: `Milestone: ${m.title}`,
      date: m.due_date!,
      type: "milestone",
      source: "milestone" as const,
    })),
    ...(contentRes.data ?? []).map((c) => ({
      id: c.id,
      title: `${c.platform}: ${c.title}`,
      date: c.publish_date!,
      type: "publish",
      source: "content" as const,
    })),
    ...(leaveRes.data ?? []).map((l) => ({
      id: l.id,
      title: `Leave (${l.leave_type})`,
      date: l.start_date,
      type: "leave",
      source: "leave" as const,
    })),
    ...(campaignsRes.data ?? []).map((cp) => ({
      id: cp.id,
      title: `Launch: ${cp.name}`,
      date: cp.start_date!,
      type: "launch",
      source: "campaign" as const,
    })),
  ];

  return (
    <div>
      <PageHeading
        title="Calendar & Scheduling"
        description="Unified agency schedule combining meetings, task deadlines, milestones, campaign launches, content, and leave."
        action={
          <Link
            href="/integrations"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:border-brand hover:text-brand"
          >
            <Plug size={14} /> Google Calendar Sync
          </Link>
        }
      />
      <CalendarWorkspace
        items={items}
        clients={(clientsRes.data ?? []) as { id: string; name: string }[]}
        projects={(projectsRes.data ?? []) as { id: string; title: string }[]}
      />
    </div>
  );
}
