import type { SupabaseClient } from "@supabase/supabase-js";

export type AutomationPayload = {
  entityId?: string | null;
  entityType?: string | null;
  projectId?: string | null;
  assigneeId?: string | null;
  title?: string | null;
  priority?: string | null;
};

type AutomationRuleRow = {
  id: string;
  name: string;
  trigger_event: string;
  action_type: string;
  conditions: { priority?: string } | null;
  enabled: boolean;
};

export async function runAutomations(
  supabase: SupabaseClient,
  organizationId: string,
  actorId: string,
  triggerEvent: string,
  payload: AutomationPayload
) {
  const { data: rules } = await supabase
    .from("automations")
    .select("id, name, trigger_event, action_type, conditions, enabled")
    .eq("organization_id", organizationId)
    .eq("trigger_event", triggerEvent)
    .eq("enabled", true);

  for (const rule of (rules ?? []) as AutomationRuleRow[]) {
    const requiredPriority = rule.conditions?.priority;
    if (requiredPriority && payload.priority && payload.priority !== requiredPriority) {
      await supabase.from("automation_runs").insert({
        organization_id: organizationId,
        automation_id: rule.id,
        trigger_event: triggerEvent,
        status: "skipped",
        summary: `Skipped "${rule.name}" (priority ${payload.priority} != ${requiredPriority})`,
      });
      continue;
    }

    try {
      let summary = `Executed "${rule.name}" (${rule.action_type})`;

      if (rule.action_type === "create_default_tasks" && payload.projectId) {
        await supabase.from("tasks").insert([
          {
            organization_id: organizationId,
            project_id: payload.projectId,
            title: "Kickoff brief and asset collection",
            status: "todo",
            priority: "medium",
            created_by: actorId,
          },
          {
            organization_id: organizationId,
            project_id: payload.projectId,
            title: "Internal QA and client review prep",
            status: "backlog",
            priority: "medium",
            created_by: actorId,
          },
        ]);
        summary = `Created default onboarding tasks for ${payload.title ?? "project"}`;
      } else if (rule.action_type === "notify_assignee" && payload.assigneeId) {
        await supabase.from("notifications").insert({
          organization_id: organizationId,
          user_id: payload.assigneeId,
          title: `Automation: ${rule.name}`,
          body: `Triggered on ${payload.title ?? triggerEvent}`,
        });
        summary = `Notified assignee for ${payload.title ?? triggerEvent}`;
      } else if (rule.action_type === "notify_manager") {
        await supabase.from("notifications").insert({
          organization_id: organizationId,
          user_id: actorId,
          title: `Automation: ${rule.name}`,
          body: `Manager alert for ${payload.title ?? triggerEvent}`,
        });
        summary = `Sent manager alert for ${payload.title ?? triggerEvent}`;
      } else if (rule.action_type === "create_revision_task" && payload.projectId) {
        await supabase.from("tasks").insert({
          organization_id: organizationId,
          project_id: payload.projectId,
          title: `Revision: ${payload.title ?? "Deliverable"}`,
          status: "revision",
          priority: "high",
          assignee_id: payload.assigneeId ?? null,
          created_by: actorId,
        });
        summary = `Created revision task for ${payload.title ?? "deliverable"}`;
      } else {
        await supabase.from("activity_logs").insert({
          organization_id: organizationId,
          actor_id: actorId,
          action: "automation.executed",
          entity_type: payload.entityType ?? "automations",
          entity_id: payload.entityId ?? null,
          summary,
        });
      }

      await supabase.from("automation_runs").insert({
        organization_id: organizationId,
        automation_id: rule.id,
        trigger_event: triggerEvent,
        status: "success",
        summary,
      });
    } catch (err: unknown) {
      await supabase.from("automation_runs").insert({
        organization_id: organizationId,
        automation_id: rule.id,
        trigger_event: triggerEvent,
        status: "failed",
        summary: `Rule "${rule.name}" failed`,
        error_message: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }
}
