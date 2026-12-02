import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import {
  Card,
  EmptyState,
  FieldLabel,
  Input,
  ParticleButton,
  Select,
  StatusPill,
  SubmitButton,
} from "@/components/ui";
import {
  createAutomation,
  deleteAutomation,
  testRunAutomation,
  toggleAutomation,
} from "@/lib/actions";
import { Play, Power, Trash2, Workflow } from "lucide-react";
import { format } from "date-fns";

export default async function AutomationsPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "automations.view");
  const supabase = await createClient();

  const [rulesRes, runsRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("automations")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false }),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("automation_runs")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .order("executed_at", { ascending: false })
        .limit(20),
    ),
  ]);

  const rules = rulesRes.data ?? [];
  const runs = runsRes.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Automation Engine"
        description="Event-driven Trigger → Condition → Action workflows with live execution logs."
      />

      <Card className="p-6">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          <Workflow size={16} className="text-brand" /> Create Workflow
          Automation
        </div>
        <p className="mt-1 text-xs text-muted">
          Every trigger and action below executes live in the server action
          pipeline and records run history.
        </p>
        <form
          action={createAutomation}
          className="mt-4 grid gap-4 md:grid-cols-4"
        >
          <div>
            <FieldLabel>Rule Name *</FieldLabel>
            <Input
              name="name"
              required
              placeholder="Auto-create onboarding tasks"
            />
          </div>
          <div>
            <FieldLabel>When (Trigger)</FieldLabel>
            <Select name="trigger_event" defaultValue="project.created">
              <option value="project.created">New project created</option>
              <option value="task.created">Task created & assigned</option>
              <option value="task.completed">Task completed</option>
              <option value="approval.submitted">Deliverable submitted</option>
              <option value="approval.approved">
                Client approved deliverable
              </option>
              <option value="approval.revision_requested">
                Revision requested
              </option>
              <option value="invoice.overdue">Invoice marked overdue</option>
            </Select>
          </div>
          <div>
            <FieldLabel>Condition (Optional Priority)</FieldLabel>
            <Select name="condition_priority" defaultValue="">
              <option value="">Any priority</option>
              <option value="high">High priority only</option>
              <option value="urgent">Urgent priority only</option>
            </Select>
          </div>
          <div>
            <FieldLabel>Then (Action)</FieldLabel>
            <Select name="action_type" defaultValue="create_default_tasks">
              <option value="create_default_tasks">
                Create default onboarding tasks
              </option>
              <option value="notify_assignee">Notify assigned teammate</option>
              <option value="notify_manager">Notify manager / owner</option>
              <option value="create_revision_task">Create revision task</option>
              <option value="create_activity">
                Write audit activity entry
              </option>
            </Select>
          </div>
          <div className="flex justify-end md:col-span-4">
            <ParticleButton
              type="submit"
              pendingLabel="Saving..."
              successLabel="Saved"
            >
              Save Automation Rule
            </ParticleButton>
          </div>
        </form>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
            Active Rules ({rules.length})
          </div>
          {rules.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No automation rules yet"
                description="Create a rule above to automate onboarding tasks, revision tasks, and team notifications."
              />
            </div>
          ) : (
            <div className="divide-y divide-line">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink">
                        {r.name}
                      </span>
                      <StatusPill value={r.enabled ? "active" : "inactive"} />
                    </div>
                    <div className="mt-1 text-xs text-muted">
                      When <b className="text-ink">{r.trigger_event}</b> → Then{" "}
                      <b className="text-brand">
                        {r.action_type.replaceAll("_", " ")}
                      </b>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <form action={testRunAutomation.bind(null, r.id)}>
                      <SubmitButton
                        size="sm"
                        variant="outline"
                        pendingText="Running..."
                        title="Test run"
                      >
                        <Play size={12} /> Test
                      </SubmitButton>
                    </form>
                    <form
                      action={toggleAutomation.bind(null, r.id, !r.enabled)}
                    >
                      <SubmitButton
                        size="sm"
                        variant="outline"
                        pendingText=""
                        aria-label={
                          r.enabled ? `Disable ${r.name}` : `Enable ${r.name}`
                        }
                        title={r.enabled ? "Disable rule" : "Enable rule"}
                      >
                        <Power size={12} />
                      </SubmitButton>
                    </form>
                    <form action={deleteAutomation.bind(null, r.id)}>
                      <SubmitButton
                        variant="ghost"
                        size="icon"
                        pendingText=""
                        aria-label={`Delete automation ${r.name}`}
                        title="Delete rule"
                        className="h-8 w-8 text-muted hover:text-brand"
                      >
                        <Trash2 size={14} />
                      </SubmitButton>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
            Execution & Failure Logs ({runs.length})
          </div>
          <div className="divide-y divide-line">
            {runs.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted">
                No automation executions yet.
              </div>
            ) : (
              runs.map((run) => (
                <div key={run.id} className="px-5 py-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-ink">
                      {run.trigger_event}
                    </span>
                    <StatusPill value={run.status} />
                  </div>
                  {run.summary && (
                    <p className="mt-1 text-muted">{run.summary}</p>
                  )}
                  {run.error_message && (
                    <p className="mt-1 font-semibold text-brand">
                      {run.error_message}
                    </p>
                  )}
                  <div className="mt-1 text-[10px] text-muted">
                    {format(new Date(run.executed_at), "dd MMM yyyy, HH:mm")}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
