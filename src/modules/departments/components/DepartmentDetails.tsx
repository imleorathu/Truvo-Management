"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Button,
  Card,
  Input,
  Select,
  Textarea,
  UserAvatar,
} from "@/components/ui";
import { MemberPicker } from "./MemberPicker";
import { departmentRequest } from "../services/department-client";
import type { Department, DepartmentMember } from "../types/department.types";

type Details = { department: Department; members: DepartmentMember[] };
export function DepartmentDetails({
  id,
  canAssignManager,
}: {
  id: string;
  canAssignManager: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<Details | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState("");
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leadId, setLeadId] = useState("");
  const [status, setStatus] = useState("active");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const next = await departmentRequest<Details>(`/${id}`);
      setData(next);
      setName(next.department.name);
      setDescription(next.department.description ?? "");
      setLeadId(next.department.lead_id ?? "");
      setStatus(next.department.status);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  async function mutate(
    action: string,
    payload: Record<string, unknown>,
    message: string,
  ) {
    if (pending) return;
    setPending(action);
    setError("");
    try {
      await departmentRequest(`/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action, ...payload }),
      });
      toast.success(message);
      setAdding(false);
      setSelected([]);
      setConfirm(null);
      setEditing(false);
      await load();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      toast.error((e as Error).message);
    } finally {
      setPending("");
    }
  }
  async function removeDepartment() {
    if (pending) return;
    setPending("delete");
    try {
      await departmentRequest(`?id=${id}`, { method: "DELETE" });
      toast.success("Department deleted.");
      router.push("/departments");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setPending("");
    }
  }
  const d = data?.department;
  return (
    <div className="space-y-5">
      <Link href="/departments" className="text-sm text-brand">
        ← Departments
      </Link>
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
      {loading && !data && (
        <div role="status" className="animate-pulse p-8 text-muted">
          Loading department…
        </div>
      )}
      {d && (
        <>
          <Card className="p-6">
            <div className="flex flex-wrap justify-between gap-3">
              <h1 className="break-words text-2xl font-medium text-ink">
                {d.name}
              </h1>
              <Button
                variant="secondary"
                onClick={() => void load()}
                loading={loading}
                loadingText="Refreshing…"
              >
                Refresh
              </Button>
            </div>
            <p className="mt-3 break-words text-sm text-muted">
              {d.description || "No description provided."}
            </p>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-muted">Manager</dt>
                <dd className="text-ink">{d.lead_name ?? "Unassigned"}</dd>
              </div>
              <div>
                <dt className="text-muted">Members</dt>
                <dd className="text-ink">
                  {d.member_count} assigned · {d.active_member_count} active
                </dd>
              </div>
              <div>
                <dt className="text-muted">Created</dt>
                <dd className="text-ink">
                  {new Date(d.created_at).toLocaleDateString()}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Status</dt>
                <dd className="capitalize text-ink">{d.status}</dd>
              </div>
            </dl>
            {d.can_manage && (
              <div className="mt-5 flex flex-wrap gap-3">
                <Button disabled={!!pending} onClick={() => setAdding(!adding)}>
                  Add Members
                </Button>
                <Button
                  variant="secondary"
                  disabled={!!pending}
                  onClick={() => setEditing(!editing)}
                >
                  Edit Department
                </Button>
                {canAssignManager && (
                  <Button
                    variant="ghost"
                    disabled={!!pending}
                    onClick={() => setDeleting(true)}
                  >
                    Delete Department
                  </Button>
                )}
              </div>
            )}
          </Card>
          {editing && (
            <Card className="p-5">
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void mutate(
                    "update",
                    { name, description, leadId: leadId || null, status },
                    "Department updated.",
                  );
                }}
              >
                <label className="block text-sm text-ink">
                  Department Name
                  <Input
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!!pending}
                  />
                </label>
                <label className="block text-sm text-ink">
                  Description
                  <Textarea
                    maxLength={1000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={!!pending}
                  />
                </label>
                <label className="block text-sm text-ink">
                  Department Manager
                  <Select
                    value={leadId}
                    disabled={!canAssignManager || !!pending}
                    onChange={(e) => setLeadId(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {data.members
                      .filter((m) => !m.department_id || m.department_id === id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </Select>
                </label>
                <label className="block text-sm text-ink">
                  Status
                  <Select
                    value={status}
                    disabled={!!pending}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </Select>
                </label>
                <Button
                  type="submit"
                  loading={pending === "update"}
                  disabled={!!pending}
                  loadingText="Saving…"
                >
                  Save Changes
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!!pending}
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
              </form>
            </Card>
          )}
          {adding && (
            <Card className="space-y-4 p-5">
              <MemberPicker
                members={data.members.filter((m) => m.department_id !== id)}
                selected={selected}
                onChange={setSelected}
                disabled={!!pending}
                departmentId={id}
              />
              <Button
                disabled={!selected.length || !!pending}
                loading={pending === "add_members"}
                loadingText="Adding Members..."
                onClick={() =>
                  void mutate(
                    "add_members",
                    { memberIds: selected },
                    "Members Added Successfully.",
                  )
                }
              >
                Add to Department
              </Button>
              <Button
                variant="ghost"
                disabled={!!pending}
                onClick={() => setAdding(false)}
              >
                Cancel
              </Button>
            </Card>
          )}
          <Card className="p-5">
            <h2 className="text-lg font-medium text-ink">Department Members</h2>
            {!d.members.length && (
              <p className="py-8 text-sm text-muted">
                No members assigned yet.
              </p>
            )}
            <div className="mt-4 divide-y divide-line">
              {d.members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center gap-3 py-4"
                >
                  <UserAvatar
                    userId={m.id}
                    src={m.avatar_url}
                    name={m.name}
                    email={m.email}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium text-ink">
                      {m.name}
                      {d.lead_id === m.id ? " · Manager" : ""}
                    </p>
                    <p className="break-all text-xs text-muted">{m.email}</p>
                    <p className="text-xs text-muted">
                      {m.role.replaceAll("_", " ")} ·{" "}
                      {m.designation ?? "No designation"}
                    </p>
                    <p className="text-xs text-muted">
                      Joined:{" "}
                      {m.joined_at
                        ? new Date(m.joined_at).toLocaleDateString()
                        : "Date not recorded"}
                    </p>
                  </div>
                  <Link
                    className="text-xs text-brand"
                    href={`/team?member=${encodeURIComponent(m.id)}`}
                  >
                    View Profile
                  </Link>
                  {d.can_manage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!!pending}
                      onClick={() => setConfirm({ id: m.id, name: m.name })}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
      {(confirm || deleting) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="department-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <Card className="max-w-md space-y-4 p-6">
            <h2 id="department-confirm-title" className="text-lg text-ink">
              {deleting ? "Delete department?" : `Remove ${confirm?.name}?`}
            </h2>
            <p className="text-sm text-muted">
              {deleting
                ? "Department assignments will be cleared."
                : "This removes the department assignment."}{" "}
              User accounts, tasks, project assignments and activity history are
              preserved.
            </p>
            <div className="flex gap-3">
              <Button
                autoFocus
                disabled={!!pending}
                variant="secondary"
                onClick={() => {
                  setConfirm(null);
                  setDeleting(false);
                }}
              >
                Cancel
              </Button>
              <Button
                loading={!!pending}
                loadingText={deleting ? "Deleting…" : "Removing Member..."}
                disabled={!!pending}
                onClick={() =>
                  deleting
                    ? void removeDepartment()
                    : void mutate(
                        "remove_member",
                        { userId: confirm!.id },
                        "Member Removed Successfully.",
                      )
                }
              >
                {deleting ? "Delete Department" : "Remove from Department"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
