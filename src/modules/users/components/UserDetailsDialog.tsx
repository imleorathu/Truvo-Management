"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { Button, UserAvatar } from "@/components/ui";
import type { ManagedUserRow } from "./UserManagementTable";

export function UserDetailsDialog({ user, onClose }: { user: ManagedUserRow; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-label={`${user.fullName} details`} onCancel={e => {e.preventDefault();onClose();}} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-line bg-surface p-6 text-ink backdrop:bg-black/50">
    <div className="flex items-center gap-3"><UserAvatar userId={user.userId} src={user.avatarUrl} name={user.fullName} size="xl"/><h2 className="break-words text-xl font-medium">{user.fullName}</h2></div>
    <dl className="my-5 grid gap-3 text-sm">{Object.entries({Email:user.email || "Unavailable",Role:user.role.replaceAll("_"," "),Department:user.departmentName ?? "Unassigned",Status:user.accountStatus ?? "Unavailable",Joined:user.joinedLabel,"Assigned tasks":String(user.assignedTaskCount ?? 0)}).map(([label,value])=><div key={label}><dt className="text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>
    <h3 className="font-medium">Project assignments</h3><ul className="my-2 space-y-2 text-sm">{user.projectAssignments?.map(p=><li key={p.id}><Link className="text-brand-ink dark:text-brand" href={`/projects/${p.id}`}>{p.title}</Link></li>)}</ul>{!user.projectAssignments?.length && <p className="text-sm text-muted">No project assignments.</p>}
    <h3 className="mt-4 font-medium">Recent activity</h3><ul className="my-2 space-y-2 text-sm">{user.recentActivity?.map(a=><li key={a.id} className="break-words">{a.summary || a.action.replaceAll("_"," ")}</li>)}</ul>{!user.recentActivity?.length && <p className="text-sm text-muted">No recorded activity.</p>}
    <Button type="button" variant="secondary" onClick={onClose}>Close details</Button>
  </dialog>;
}
