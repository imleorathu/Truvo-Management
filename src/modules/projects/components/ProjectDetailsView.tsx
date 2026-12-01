import Link from "next/link";
import { ArrowLeft, CheckCircle2, Circle } from "lucide-react";
import { format } from "date-fns";
import { PageHeading } from "@/components/page-heading";
import {
  Card,
  FieldLabel,
  Input,
  Select,
  StatusPill,
  SubmitButton,
  Textarea,
} from "@/components/ui";
import { cn } from "@/utils";
import {
  addComment,
  addMilestone,
  addProjectMember,
  createTask,
  toggleMilestone,
  updateProjectStatus,
} from "@/lib/actions";
import type { ProjectDetailData } from "../types/project.types";

const TABS = [
  ["overview", "Overview"],
  ["tasks", "Tasks"],
  ["timeline", "Milestones and timeline"],
  ["files", "Files"],
  ["discussions", "Discussions"],
  ["team", "Team"],
  ["financials", "Financials"],
] as const;

export function ProjectDetailsView({
  data,
  activeTab,
}: {
  data: ProjectDetailData;
  activeTab: string;
}) {
  const { project, tasks, milestones, files, comments, projectMembers, orgMembers } = data;
  const id = project.id;
  const doneCount = tasks.filter((t) => t.status === "completed").length;
  const progress = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  async function postProjectComment(formData: FormData) {
    "use server";
    const body = String(formData.get("body") ?? "");
    await addComment("project", id, body, `/projects/${id}?tab=discussions`);
  }

  return (
    <div className="space-y-6">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1.5 text-[13px] text-secondary hover:text-ink"
      >
        <ArrowLeft size={14} /> Back to projects
      </Link>

      <PageHeading
        title={project.title}
        description={`${project.client_name ?? "Internal project"} · Due ${project.due_date ?? "TBD"}`}
        action={
          <div className="flex items-center gap-2">
            <StatusPill value={project.priority} />
            <StatusPill value={project.status} />
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5 rounded-[12px] border border-line bg-surface p-1.5">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={`/projects/${id}?tab=${key}`}
            className={cn(
              "rounded-[8px] px-3.5 py-2 text-[13px] font-medium transition",
              activeTab === key
                ? "bg-brand text-[#080808]"
                : "text-secondary hover:bg-surface-muted hover:text-ink"
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2">
            <h2 className="text-[15px] font-medium text-ink">Project scope</h2>
            <p className="mt-2 whitespace-pre-wrap text-[14px] leading-6 text-secondary">
              {project.description ?? "No project description added yet."}
            </p>
            <div className="mt-6">
              <div className="mb-2 flex justify-between text-[13px]">
                <span className="text-secondary">Delivery completion</span>
                <span className="font-mono text-[12px] text-ink">
                  {progress}% ({doneCount}/{tasks.length} tasks)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-brand" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-[15px] font-medium text-ink">Status control</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {["planning", "active", "on_hold", "in_review", "completed"].map((s) => (
                <form key={s} action={updateProjectStatus.bind(null, id, s)}>
                  <SubmitButton
                    variant={project.status === s ? "primary" : "outline"}
                    size="sm"
                    pendingText="Updating..."
                    className={cn(
                      "w-full text-[12px] capitalize",
                      project.status !== s && "bg-surface-muted hover:border-brand"
                    )}
                  >
                    {s.replaceAll("_", " ")}
                  </SubmitButton>
                </form>
              ))}
            </div>
            <div className="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
              <div className="flex justify-between">
                <span className="text-muted">Start date</span>
                <span className="font-mono text-[12px] text-ink">{project.start_date ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Due date</span>
                <span className="font-mono text-[12px] text-ink">{project.due_date ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Budget</span>
                <span className="font-mono text-[12px] text-ink">
                  {project.budget ? `LKR ${Number(project.budget).toLocaleString()}` : "—"}
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {activeTab === "tasks" && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_.7fr]">
          <Card className="divide-y divide-line">
            <div className="px-5 py-4 text-[14px] font-medium text-ink">
              Project tasks ({tasks.length})
            </div>
            {tasks.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No tasks in this project yet.
              </div>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-[13px]">
                  <div>
                    <div className="font-medium text-ink">{t.title}</div>
                    <div className="text-[12px] text-muted">
                      Due {t.due_date ?? "TBD"} · Est. {t.estimated_hours ?? 0}h
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill value={t.priority} />
                    <StatusPill value={t.status} />
                  </div>
                </div>
              ))
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-[14px] font-medium text-ink">Add task to project</h3>
            <form action={createTask} className="mt-4 space-y-3">
              <input type="hidden" name="project_id" value={id} />
              <Input name="title" required placeholder="Task title" />
              <Textarea name="description" rows={2} placeholder="Task brief..." />
              <Select name="assignee_id" defaultValue="">
                <option value="">Unassigned</option>
                {orgMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Select name="priority" defaultValue="medium">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </Select>
                <Input name="due_date" type="date" />
              </div>
              <SubmitButton pendingText="Adding task..." className="w-full">
                Add task
              </SubmitButton>
            </form>
          </Card>
        </div>
      )}

      {activeTab === "timeline" && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <Card className="divide-y divide-line">
            <div className="px-5 py-4 text-[14px] font-medium text-ink">Milestones</div>
            {milestones.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">No milestones yet.</div>
            ) : (
              milestones.map((m) => {
                const isDone = m.status === "completed";
                return (
                  <div key={m.id} className="flex items-center justify-between px-5 py-4">
                    <form action={toggleMilestone.bind(null, m.id, id, !isDone)} className="flex items-center gap-3">
                      <button className="text-brand">
                        {isDone ? <CheckCircle2 size={18} /> : <Circle size={18} className="text-muted" />}
                      </button>
                      <div>
                        <div className={cn("text-[14px] font-medium", isDone ? "line-through text-muted" : "text-ink")}>
                          {m.title}
                        </div>
                        <div className="text-[12px] text-muted">Target: {m.due_date ?? "TBD"}</div>
                      </div>
                    </form>
                    <StatusPill value={m.status} />
                  </div>
                );
              })
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-[14px] font-medium text-ink">Add milestone</h3>
            <form action={addMilestone.bind(null, id)} className="mt-4 space-y-3">
              <FieldLabel>Milestone title *</FieldLabel>
              <Input name="title" required placeholder="e.g. Brand strategy sign-off" />
              <FieldLabel>Due date</FieldLabel>
              <Input name="due_date" type="date" />
              <SubmitButton pendingText="Adding milestone..." className="w-full">
                Add milestone
              </SubmitButton>
            </form>
          </Card>
        </div>
      )}

      {activeTab === "files" && (
        <Card className="divide-y divide-line">
          <div className="flex items-center justify-between px-5 py-4">
            <span className="text-[14px] font-medium text-ink">Project files ({files.length})</span>
            <Link href="/files" className="text-[13px] text-brand hover:underline">
              Upload in file manager
            </Link>
          </div>
          {files.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-muted">
              No files attached to this project yet.
            </div>
          ) : (
            files.map((f) => (
              <div key={f.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                <span className="font-medium text-ink">{f.file_name}</span>
                <span className="font-mono text-[12px] text-muted">{f.mime_type ?? "file"}</span>
              </div>
            ))
          )}
        </Card>
      )}

      {activeTab === "discussions" && (
        <div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
          <Card className="divide-y divide-line">
            <div className="px-5 py-4 text-[14px] font-medium text-ink">Project discussions</div>
            {comments.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">Start a project thread.</div>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="px-5 py-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-ink">{c.author_name}</span>
                    <span className="font-mono text-[11px] text-muted">
                      {format(new Date(c.created_at), "dd MMM yyyy, HH:mm")}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-5 text-secondary">
                    {c.body}
                  </p>
                </div>
              ))
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-[14px] font-medium text-ink">Post update</h3>
            <form action={postProjectComment} className="mt-4 space-y-3">
              <Textarea name="body" required rows={4} placeholder="Share progress, blockers, or @mention a teammate..." />
              <SubmitButton pendingText="Posting comment..." className="w-full">
                Post comment
              </SubmitButton>
            </form>
          </Card>
        </div>
      )}

      {activeTab === "team" && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <Card className="divide-y divide-line">
            <div className="px-5 py-4 text-[14px] font-medium text-ink">Assigned project team</div>
            {projectMembers.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">No project members assigned yet.</div>
            ) : (
              projectMembers.map((pm) => (
                <div key={pm.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <div>
                    <div className="font-medium text-ink">{pm.full_name}</div>
                    <div className="text-[12px] text-muted">{pm.job_title ?? "Agency team"}</div>
                  </div>
                  <StatusPill value={pm.project_role} />
                </div>
              ))
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-[14px] font-medium text-ink">Assign team member</h3>
            <form action={addProjectMember.bind(null, id)} className="mt-4 space-y-3">
              <Select name="user_id" required defaultValue="">
                <option value="" disabled>
                  Select team member
                </option>
                {orgMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
              <Input name="project_role" placeholder="Role (e.g. Lead designer, Copywriter)" defaultValue="contributor" />
              <SubmitButton pendingText="Assigning..." className="w-full">
                Assign member
              </SubmitButton>
            </form>
          </Card>
        </div>
      )}

      {activeTab === "financials" && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-5">
            <div className="text-[12px] text-muted">Project budget</div>
            <div className="mt-2 font-mono text-[24px] font-medium text-ink">
              LKR {Number(project.budget ?? 0).toLocaleString()}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-[12px] text-muted">Billed (invoices)</div>
            <div className="mt-2 font-mono text-[24px] font-medium text-ink">
              LKR {data.totalInvoiced.toLocaleString()}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-[12px] text-muted">Direct margin</div>
            <div className="mt-2 font-mono text-[24px] font-medium text-brand">
              LKR {(Number(project.budget ?? 0) - data.totalExpenses).toLocaleString()}
            </div>
            <div className="mt-1 text-[12px] text-muted">
              Expenses: LKR {data.totalExpenses.toLocaleString()}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
