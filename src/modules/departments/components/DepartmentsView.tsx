"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { formatClientError } from "@/utils/reliability";

export type DepartmentListItem = {
  id: string;
  name: string;
  description: string | null;
  lead_id: string | null;
  lead_name: string | null;
  member_count: number;
};

export function DepartmentsView({
  initialDepartments,
  members,
  canManage,
}: {
  initialDepartments: DepartmentListItem[];
  members: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [departments, setDepartments] =
    useState<DepartmentListItem[]>(initialDepartments);
  const [name, setName] = useState("");
  const [leadId, setLeadId] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("Department name is required.");
      return;
    }

    setCreating(true);
    setFormError(null);

    try {
      const res = await fetch("/api/v1/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          leadId: leadId || undefined,
          description: description.trim() || undefined,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        department?: DepartmentListItem;
      };

      if (!res.ok || !body.department) {
        const msg = body.error || "Unable to create department. Please try again.";
        setFormError(msg);
        toast.error(msg);
        return;
      }

      setDepartments((prev) =>
        [...prev, body.department!].sort((a, b) => a.name.localeCompare(b.name))
      );
      setName("");
      setLeadId("");
      setDescription("");
      toast.success(`Department "${body.department.name}" created.`);
      router.refresh();
    } catch (err: unknown) {
      const msg = formatClientError(
        err,
        "Unable to create department. Please try again."
      );
      setFormError(msg);
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(dept: DepartmentListItem) {
    if (deletingId) return;
    setDeletingId(dept.id);
    try {
      const res = await fetch(
        `/api/v1/departments?id=${encodeURIComponent(dept.id)}`,
        { method: "DELETE" }
      );
      const body = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !body.success) {
        toast.error(body.error || "Unable to delete department.");
        return;
      }
      setDepartments((prev) => prev.filter((d) => d.id !== dept.id));
      toast.success(`Department "${dept.name}" deleted.`);
      router.refresh();
    } catch (err: unknown) {
      toast.error(formatClientError(err, "Unable to delete department."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">Create Department</h2>
          <form onSubmit={handleCreate} className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <FieldLabel>Department Name *</FieldLabel>
              <Input
                name="name"
                required
                disabled={creating}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Creative & Brand Design"
              />
            </div>
            <div>
              <FieldLabel>Department Lead</FieldLabel>
              <Select
                name="lead_id"
                disabled={creating}
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                type="submit"
                loading={creating}
                loadingText="Creating Department..."
                className="w-full"
              >
                Add Department
              </Button>
            </div>
            <div className="md:col-span-3">
              <FieldLabel>Description</FieldLabel>
              <Textarea
                name="description"
                rows={2}
                disabled={creating}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Scope of responsibilities and deliverables..."
              />
            </div>
            {formError && (
              <div className="md:col-span-3 rounded-[8px] border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12px] font-medium text-red-700 dark:text-red-300">
                {formError}
              </div>
            )}
          </form>
        </Card>
      )}

      {departments.length === 0 ? (
        <EmptyState
          title="No departments created yet"
          description="Create departments to group projects, team members, files, and workload reporting."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((d) => (
            <Card key={d.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/12 text-brand">
                    <Building2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-ink">
                      {d.name}
                    </div>
                    <div className="text-xs text-muted">
                      Lead: {d.lead_name ?? "Unassigned"}
                    </div>
                  </div>
                </div>
                {canManage && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    loading={deletingId === d.id}
                    loadingText=""
                    aria-label={`Delete department ${d.name}`}
                    title="Delete department"
                    onClick={() => handleDelete(d)}
                    className="h-8 w-8 text-muted hover:bg-brand/10 hover:text-brand"
                  >
                    <Trash2 size={14} />
                  </Button>
                )}
              </div>
              {d.description && (
                <p className="mt-3 text-xs leading-5 text-muted">
                  {d.description}
                </p>
              )}
              <div className="mt-4 border-t border-line pt-3 text-xs font-bold text-ink">
                {d.member_count} assigned team member
                {d.member_count === 1 ? "" : "s"}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
