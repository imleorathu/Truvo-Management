"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { DepartmentEditor } from "./DepartmentEditor";
import { DeleteDepartmentDialog } from "./DeleteDepartmentDialog";
import { MoreHorizontal } from "lucide-react";
import { MemberPicker } from "./MemberPicker";
import { departmentRequest } from "../services/department-client";
import type { Department, DepartmentMember } from "../types/department.types";

type Listing = {
  departments: Department[];
  members: DepartmentMember[];
  canCreate: boolean;
};
export function DepartmentsView() {
  const router = useRouter();
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(
    null,
  );
  const [deletingDepartment, setDeletingDepartment] =
    useState<Department | null>(null);
  const [data, setData] = useState<Listing | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leadId, setLeadId] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("name");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await departmentRequest<Listing>());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await departmentRequest("", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          leadId: leadId || null,
          memberIds,
          status,
        }),
      });
      setOpen(false);
      setName("");
      setDescription("");
      setLeadId("");
      setMemberIds([]);
      setStatus("active");
      setSearch("");
      setFilter("");
      toast.success("Department Created Successfully.");
      await load();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const filtered = (data?.departments ?? [])
    .filter(
      (d) =>
        d.name.toLowerCase().includes(search.toLowerCase()) &&
        (!filter || d.status === filter),
    )
    .sort((a, b) =>
      sort === "members"
        ? b.member_count - a.member_count
        : sort === "newest"
          ? Date.parse(b.created_at) - Date.parse(a.created_at)
          : a.name.localeCompare(b.name),
    );
  return (
    <div className="space-y-5">
      {editingDepartment && data && (
        <DepartmentEditor
          key={editingDepartment.id}
          department={editingDepartment}
          members={data.members}
          canAssignManager={data.canCreate}
          onClose={() => setEditingDepartment(null)}
          onSaved={() => {
            setEditingDepartment(null);
            void load();
          }}
        />
      )}
      {deletingDepartment && (
        <DeleteDepartmentDialog
          department={deletingDepartment}
          onClose={() => setDeletingDepartment(null)}
          onDeleted={() => {
            setDeletingDepartment(null);
            void load();
          }}
        />
      )}
      <div className="flex flex-wrap gap-3">
        <Input
          className="max-w-sm"
          aria-label="Search departments"
          placeholder="Search departments…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          aria-label="Filter department status"
          className="max-w-40"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
        <Select
          className="max-w-40"
          aria-label="Sort departments"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="name">Name</option>
          <option value="members">Most members</option>
          <option value="newest">Newest</option>
        </Select>
        <Button
          variant="secondary"
          onClick={() => void load()}
          loading={loading}
          loadingText="Refreshing…"
        >
          Refresh
        </Button>
        {data?.canCreate && (
          <Button onClick={() => setOpen(true)}>Create Department</Button>
        )}
      </div>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-line p-4 text-sm text-red-600"
        >
          {error}{" "}
          <Button variant="ghost" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {open && (
        <Card className="p-6">
          <h2 className="text-lg font-medium text-ink">Create Department</h2>
          <form onSubmit={create} className="mt-4 space-y-4">
            <label className="block text-sm text-ink">
              Department Name *
              <Input
                name="department_name"
                required
                maxLength={120}
                value={name}
                disabled={saving}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="block text-sm text-ink">
              Description
              <Textarea
                maxLength={1000}
                value={description}
                disabled={saving}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <label className="block text-sm text-ink">
              Department Manager
              <Select
                value={leadId}
                disabled={saving}
                onChange={(e) => {
                  setLeadId(e.target.value);
                  if (e.target.value)
                    setMemberIds((ids) =>
                      Array.from(new Set([...ids, e.target.value])),
                    );
                }}
              >
                <option value="">Unassigned</option>
                {data?.members
                  .filter((m) => !m.department_id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </Select>
            </label>
            <MemberPicker
              members={data?.members ?? []}
              selected={memberIds}
              onChange={setMemberIds}
              disabled={saving}
            />
            <label className="block text-sm text-ink">
              Status
              <Select
                value={status}
                disabled={saving}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </label>
            <p className="text-xs text-muted">
              The manager is included as a department member when saved.
            </p>
            <div className="flex gap-3">
              <Button
                type="submit"
                loading={saving}
                loadingText="Creating Department..."
              >
                Create Department
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => {
                  setOpen(false);
                  setError("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}
      {loading && !data ? (
        <div
          role="status"
          className="rounded-xl border border-line p-8 text-sm text-muted animate-pulse"
        >
          Loading departments…
        </div>
      ) : data && !filtered.length ? (
        <EmptyState
          title={
            data.departments.length
              ? "No matching departments"
              : "No departments yet"
          }
          description={
            data.canCreate
              ? "Create a department to organize your team."
              : "Departments you are authorized to view will appear here."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((d) => (
            <Card key={d.id} className="p-5">
              <details className="relative float-right ml-2">
                <summary
                  aria-label={`Actions for ${d.name}`}
                  className="cursor-pointer list-none rounded-lg p-2 text-secondary hover:bg-surface-muted"
                >
                  <MoreHorizontal size={18} />
                </summary>
                <div className="studio-popover absolute right-0 z-20 w-48 space-y-1 rounded-xl p-2">
                  <Link
                    className="block rounded-lg p-2 text-sm hover:bg-surface-muted"
                    href={`/departments/${d.id}`}
                  >
                    View Department
                  </Link>
                  {d.can_manage && (
                    <button
                      type="button"
                      className="block w-full rounded-lg p-2 text-left text-sm hover:bg-surface-muted"
                      onClick={(e) => {
                        e.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        setEditingDepartment(d);
                      }}
                    >
                      Edit Department
                    </button>
                  )}
                  {d.can_delete && (
                    <button
                      type="button"
                      className="block w-full rounded-lg p-2 text-left text-sm text-brand-ink hover:bg-surface-muted dark:text-brand"
                      onClick={(e) => {
                        e.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        setDeletingDepartment(d);
                      }}
                    >
                      Delete Department
                    </button>
                  )}
                </div>
              </details>
              <Link
                href={`/departments/${d.id}`}
                className="block break-words text-lg font-medium text-ink hover:text-brand"
              >
                {d.name}
              </Link>
              <p className="mt-2 text-xs text-muted">
                Manager: {d.lead_name ?? "Unassigned"}
              </p>
              <p className="mt-3 break-words text-sm text-muted">
                {d.description}
              </p>
              <div className="mt-4 flex justify-between border-t border-line pt-3 text-xs text-ink">
                <span>{d.member_count} assigned members</span>
                <span>{d.status === "active" ? "Active" : "Inactive"}</span>
              </div>
              <Link
                href={`/departments/${d.id}`}
                className="mt-4 inline-block text-sm text-brand"
              >
                View department →
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
