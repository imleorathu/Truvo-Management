"use client";

import { UserDetailsDialog } from "./UserDetailsDialog";
import { useMemo, useState } from "react";
import { AlertTriangle, Search, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  FieldLabel,
  Input,
  ParticleButton,
  StatusPill,
  UserAvatar,
} from "@/components/ui";
import { formatDateInTz } from "@/utils";
import { evaluateDeleteUserPermission } from "../delete-user-rules";

export interface ManagedUserRow {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  jobTitle: string | null;
  departmentName?: string | null;
  role: string;
  accountStatus?: string;
  projectAssignments?: {id:string;title:string}[];
  recentActivity?: {id:string;action:string;summary:string|null}[];
  joinedLabel: string;
  assignedTaskCount?: number;
}

export interface DeletedUserAuditRow {
  id: string;
  userId: string;
  email: string;
  role: string;
  deletedAt: string;
  reason: string | null;
}

const ROLES = [
  "owner",
  "admin",
  "project_manager",
  "department_manager",
  "account_manager",
  "finance_manager",
  "member",
  "freelancer",
  "client",
];

export function UserManagementTable({
  initialMembers,
  initialDeletedUsers,
  actorId,
  actorRole,
  organizationName,
}: {
  initialMembers: ManagedUserRow[];
  initialDeletedUsers: DeletedUserAuditRow[];
  actorId: string;
  actorRole: string;
  organizationName: string;
}) {
  const [selectedUser, setSelectedUser] = useState<ManagedUserRow | null>(null);
  const [members, setMembers] = useState<ManagedUserRow[]>(initialMembers);
  const [deletedUsers, setDeletedUsers] =
    useState<DeletedUserAuditRow[]>(initialDeletedUsers);
  const [view, setView] = useState<"active" | "deleted">("active");
  const [search, setSearch] = useState("");
  const [draftRoles, setDraftRoles] = useState<Record<string, string>>({});
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUserRow | null>(null);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleRoleUpdate(member: ManagedUserRow) {
    const nextRole = draftRoles[member.userId] ?? member.role;
    if (nextRole === member.role) return;
    setUpdatingRoleId(member.userId);
    try {
      const res = await fetch(
        `/api/v1/users/${encodeURIComponent(member.userId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: nextRole }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not update user role.");
        return;
      }
      setMembers((prev) =>
        prev.map((m) =>
          m.userId === member.userId ? { ...m, role: nextRole } : m,
        ),
      );
      toast.success("Role updated.");
    } catch {
      toast.error("Network error updating role.");
    } finally {
      setUpdatingRoleId(null);
    }
  }

  const isAdmin = ["owner", "admin"].includes(actorRole);
  const activeOwnerCount = useMemo(
    () => members.filter((m) => m.role === "owner").length,
    [members],
  );

  const stats = useMemo(() => {
    const admins = members.filter((m) =>
      ["owner", "admin"].includes(m.role),
    ).length;
    const clients = members.filter((m) => m.role === "client").length;
    const team = members.length - admins - clients;
    return { total: members.length, admins, team, clients };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.departmentName?.toLowerCase().includes(q) ?? false) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q),
    );
  }, [members, search]);

  function openDeleteModal(member: ManagedUserRow) {
    setDeleteTarget(member);
    setConfirmEmail("");
    setReason("");
  }

  async function handleConfirmDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget || deleting) return;

    if (
      confirmEmail.trim().toLowerCase() !== deleteTarget.email.toLowerCase()
    ) {
      toast.error("Type the user's exact email address to confirm deletion.");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(
        `/api/v1/users/${encodeURIComponent(deleteTarget.userId)}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            confirmEmail: confirmEmail.trim(),
            reason: reason.trim() || undefined,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not delete user.");
        return;
      }

      setMembers((prev) =>
        prev.filter((m) => m.userId !== deleteTarget.userId),
      );
      setDeletedUsers((prev) => [
        {
          id: `local-${Date.now()}`,
          userId: deleteTarget.userId,
          email: deleteTarget.email,
          role: deleteTarget.role,
          deletedAt: new Date().toISOString(),
          reason: reason.trim() || null,
        },
        ...prev,
      ]);
      toast.success("User successfully deleted.");
      setDeleteTarget(null);
    } catch {
      toast.error("Network error while deleting user.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      {selectedUser && <UserDetailsDialog user={selectedUser} onClose={()=>setSelectedUser(null)}/>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted">
            Active Users
          </div>
          <div className="mt-1 text-2xl font-semibold text-ink">
            {stats.total}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted">
            Owners & Admins
          </div>
          <div className="mt-1 text-2xl font-semibold text-ink">
            {stats.admins}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted">
            Team Members
          </div>
          <div className="mt-1 text-2xl font-semibold text-ink">
            {stats.team}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted">
            Clients
          </div>
          <div className="mt-1 text-2xl font-semibold text-ink">
            {stats.clients}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView("active")}
              className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition ${
                view === "active"
                  ? "bg-[#080808] text-[#F4F4F2]"
                  : "border border-line text-secondary hover:bg-surface-muted"
              }`}
            >
              <Users size={14} /> Active ({members.length})
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setView("deleted")}
                className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition ${
                  view === "deleted"
                    ? "bg-[#080808] text-[#F4F4F2]"
                    : "border border-line text-secondary hover:bg-surface-muted"
                }`}
              >
                Deleted ({deletedUsers.length})
              </button>
            )}
          </div>

          {view === "active" && (
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search users by name, email, role..."
                className="h-9 w-full rounded-[8px] border border-line bg-surface pl-8 pr-3 text-[13px] text-ink outline-none focus:border-ink"
              />
            </div>
          )}
        </div>

        {view === "active" ? (
          <div className="divide-y divide-line">
            {filteredMembers.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No active users match your search.
              </div>
            ) : (
              filteredMembers.map((m) => {
                const canDelete = evaluateDeleteUserPermission({
                  actorId,
                  actorRole,
                  targetId: m.userId,
                  targetRole: m.role,
                  sameOrganization: true,
                  activeOwnerCount,
                }).allowed;

                return (
                  <div
                    key={m.membershipId}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        userId={m.userId}
                        src={m.avatarUrl}
                        name={m.fullName}
                        email={m.email}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                          {actorRole === "owner" ? <button type="button" className="truncate text-left hover:underline" onClick={()=>setSelectedUser(m)}>{m.fullName}</button> : <span className="truncate">{m.fullName}</span>}
                          {m.accountStatus && (
                            <StatusPill value={m.accountStatus} />
                          )}
                          {m.userId === actorId && (
                            <span className="rounded-full bg-brand/12 px-2 py-0.5 text-[10px] font-medium text-brand">
                              You
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-muted">
                          {m.email} · {m.jobTitle ?? "Member"}
                          {m.departmentName ? ` · ${m.departmentName}` : ""} ·
                          Joined {m.joinedLabel}
                          {typeof m.assignedTaskCount === "number" && (
                            <span>
                              {" "}
                              · {m.assignedTaskCount} assigned{" "}
                              {m.assignedTaskCount === 1 ? "task" : "tasks"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isAdmin &&
                      m.userId !== actorId &&
                      (m.role !== "owner" || actorRole === "owner") ? (
                        <div className="flex items-center gap-2">
                          <select
                            name="role"
                            value={draftRoles[m.userId] ?? m.role}
                            onChange={(e) =>
                              setDraftRoles((prev) => ({
                                ...prev,
                                [m.userId]: e.target.value,
                              }))
                            }
                            aria-label={`Role for ${m.fullName}`}
                            className="rounded-xl border border-line bg-surface-muted px-3 py-1.5 text-xs font-bold capitalize text-ink"
                          >
                            {ROLES.filter(
                              (r) => r !== "owner" || actorRole === "owner",
                            ).map((r) => (
                              <option key={r} value={r}>
                                {r.replaceAll("_", " ")}
                              </option>
                            ))}
                          </select>
                          <ParticleButton
                            size="sm"
                            variant="outline"
                            type="button"
                            disabled={updatingRoleId === m.userId}
                            onClick={() => handleRoleUpdate(m)}
                            pendingLabel="Updating..."
                            successLabel="Updated"
                          >
                            Update
                          </ParticleButton>
                        </div>
                      ) : (
                        <StatusPill value={m.role} />
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => openDeleteModal(m)}
                          aria-label={`Delete ${m.fullName}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-red-600/30 bg-red-600/5 px-2.5 text-xs font-medium text-red-600 transition hover:bg-red-600 hover:text-white"
                        >
                          <Trash2 size={13} /> Delete User
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="divide-y divide-line">
            {deletedUsers.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No deleted users recorded in this workspace.
              </div>
            ) : (
              deletedUsers.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-1 px-5 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="font-semibold text-ink">{item.email}</div>
                    <div className="text-muted">
                      Former role: {item.role.replaceAll("_", " ")}
                      {item.reason ? ` · Reason: ${item.reason}` : ""}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-muted">
                    Deleted {formatDateInTz(item.deletedAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </Card>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-modal-title"
        >
          <div className="w-full max-w-[460px] rounded-[16px] border border-line bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600/10 text-red-600">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3
                    id="delete-user-modal-title"
                    className="text-[17px] font-semibold text-ink"
                  >
                    Delete User?
                  </h3>
                  <p className="mt-0.5 text-[13px] text-secondary">
                    Are you sure you want to delete this user from your TRUVO
                    workspace? Their active access will be revoked.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !deleting && setDeleteTarget(null)}
                className="rounded-md p-1 text-muted hover:bg-surface-muted hover:text-ink"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-1.5 rounded-[10px] border border-line bg-surface-muted/60 p-3.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Full name</span>
                <span className="font-medium text-ink">
                  {deleteTarget.fullName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Email</span>
                <span className="font-mono text-[12px] text-ink">
                  {deleteTarget.email}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Current role</span>
                <span className="capitalize text-ink">
                  {deleteTarget.role.replaceAll("_", " ")}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Workspace</span>
                <span className="text-ink">{organizationName}</span>
              </div>
            </div>

            <form onSubmit={handleConfirmDelete} className="mt-4 space-y-3.5">
              <div>
                <FieldLabel>
                  Type{" "}
                  <span className="font-mono text-ink">
                    {deleteTarget.email}
                  </span>{" "}
                  to confirm
                </FieldLabel>
                <Input
                  required
                  autoFocus
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  placeholder={deleteTarget.email}
                />
              </div>

              <div>
                <FieldLabel>Reason (optional)</FieldLabel>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Offboarding completed"
                />
              </div>

              <p className="text-[11px] leading-4 text-muted">
                Active sessions and pending invitations will be revoked
                immediately. Historical projects, tasks, attendance, and work
                logs remain preserved for audit integrity.
              </p>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <button
                  type="submit"
                  disabled={
                    deleting ||
                    confirmEmail.trim().toLowerCase() !==
                      deleteTarget.email.toLowerCase()
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-red-600 px-4 text-[13px] font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 size={14} />
                  {deleting ? "Deleting user..." : "Delete User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
