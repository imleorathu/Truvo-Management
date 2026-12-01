import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { PageHeading } from "@/components/page-heading";
import { Card, EmptyState, FieldLabel, Input, Select, SubmitButton, Textarea } from "@/components/ui";
import { createDepartment, deleteDepartment } from "@/lib/actions";
import { Building2, Trash2 } from "lucide-react";

export default async function DepartmentsPage() {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();

  const [deptsRes, membersRes, profilesRes] = await Promise.all([
    supabase.from("departments").select("*, profiles(full_name)").eq("organization_id", ctx.organizationId).order("name"),
    supabase.from("memberships").select("user_id, role, profiles(full_name)").eq("organization_id", ctx.organizationId),
    supabase.from("profiles").select("id, department_id"),
  ]);

  type MemberJoin = { user_id: string; role: string; profiles: { full_name: string | null } | null };
  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({ id: m.user_id, name: m.profiles?.full_name ?? "Team Member" }));

  const departments = deptsRes.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Departments"
        description="Organize TRUVO teams into Creative, Performance Marketing, Strategy, Production, and Tech units."
      />

      <Card className="p-6">
        <h2 className="text-sm font-medium text-ink">Create Department</h2>
        <form action={createDepartment} className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <FieldLabel>Department Name *</FieldLabel>
            <Input name="name" required placeholder="e.g. Creative & Brand Design" />
          </div>
          <div>
            <FieldLabel>Department Lead</FieldLabel>
            <Select name="lead_id" defaultValue="">
              <option value="">Unassigned</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </div>
          <div className="flex items-end">
            <SubmitButton pendingText="Adding..." className="w-full">Add Department</SubmitButton>
          </div>
          <div className="md:col-span-3">
            <FieldLabel>Description</FieldLabel>
            <Textarea name="description" rows={2} placeholder="Scope of responsibilities and deliverables..." />
          </div>
        </form>
      </Card>

      {departments.length === 0 ? (
        <EmptyState
          title="No departments created yet"
          description="Create departments to group projects, team members, files, and workload reporting."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((d) => {
            const count = (profilesRes.data ?? []).filter((p) => p.department_id === d.id).length;
            return (
              <Card key={d.id} className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/12 text-brand">
                      <Building2 size={18} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-ink">{d.name}</div>
                      <div className="text-xs text-muted">
                        Lead: {(d.profiles as { full_name?: string } | null)?.full_name ?? "Unassigned"}
                      </div>
                    </div>
                  </div>
                  <form action={deleteDepartment.bind(null, d.id)}>
                    <SubmitButton
                      variant="ghost"
                      size="icon"
                      pendingText=""
                      aria-label={`Delete department ${d.name}`}
                      title="Delete department"
                      className="h-8 w-8 text-muted hover:bg-brand/10 hover:text-brand"
                    >
                      <Trash2 size={14} />
                    </SubmitButton>
                  </form>
                </div>
                {d.description && <p className="mt-3 text-xs leading-5 text-muted">{d.description}</p>}
                <div className="mt-4 border-t border-line pt-3 text-xs font-bold text-ink">
                  {count} assigned team member{count === 1 ? "" : "s"}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
