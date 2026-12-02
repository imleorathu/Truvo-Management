"use client";

import { UserAvatar, type UserAvatarSize } from "./UserAvatar";
import { cn } from "@/utils/cn";

export interface TaskAssigneeItem {
  id: string;
  name: string;
  avatarUrl?: string | null;
  role?: string | null;
}

/**
 * Normalizes a task's assignee list from `assignee_ids[]` and legacy `assignee_id`
 * without duplicates, preserving order.
 */
export function resolveTaskAssigneeIds(task: {
  assignee_id?: string | null;
  assignee_ids?: string[] | null;
}): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const id of task.assignee_ids ?? []) {
    if (id && !seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }
  if (task.assignee_id && !seen.has(task.assignee_id)) {
    seen.add(task.assignee_id);
    ordered.push(task.assignee_id);
  }
  return ordered;
}

export function TaskAssigneesGroup({
  assignees,
  maxVisible = 4,
  maxNames = 2,
  size = "xs",
  showNames = false,
  emptyLabel = "Unassigned",
  className,
}: {
  assignees: TaskAssigneeItem[];
  maxVisible?: number;
  maxNames?: number;
  size?: UserAvatarSize;
  showNames?: boolean | "compact" | "full";
  emptyLabel?: string;
  className?: string;
}) {
  // Deduplicate by id while preserving order
  const unique: TaskAssigneeItem[] = [];
  const seen = new Set<string>();
  for (const item of assignees) {
    if (!item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }

  if (unique.length === 0) {
    return (
      <span className={cn("text-[11px] text-muted", className)}>
        {emptyLabel}
      </span>
    );
  }

  const allNames = unique.map((m) => m.name).join(", ");

  if (showNames === "full" || showNames === true) {
    return (
      <div
        className={cn("flex flex-wrap items-center gap-1.5", className)}
        aria-label={`Assigned to ${allNames}`}
      >
        {unique.map((member) => (
          <span
            key={member.id}
            title={
              member.role ? `${member.name} (${member.role})` : member.name
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/70 py-0.5 pl-0.5 pr-2 text-[11px] text-ink"
          >
            <UserAvatar
              userId={member.id}
              src={member.avatarUrl}
              name={member.name}
              size={size}
            />
            <span className="max-w-[140px] truncate">{member.name}</span>
          </span>
        ))}
      </div>
    );
  }

  const visible = unique.slice(0, maxVisible);
  const overflowCount = unique.length - visible.length;
  const hiddenNames = unique
    .slice(maxVisible)
    .map((m) => m.name)
    .join(", ");

  const compactLabel =
    unique.length <= maxNames
      ? allNames
      : `${unique
          .slice(0, maxNames)
          .map((m) => m.name)
          .join(", ")} +${unique.length - maxNames}`;

  const badgeSize =
    size === "xs"
      ? "h-6 min-w-[24px] px-1 text-[10px]"
      : "h-7 min-w-[28px] px-1.5 text-[11px]";

  return (
    <div
      className={cn("inline-flex min-w-0 items-center gap-2", className)}
      title={allNames}
      aria-label={`Assigned to ${allNames}`}
    >
      <div className="flex shrink-0 items-center -space-x-1.5">
        {visible.map((member) => (
          <span
            key={member.id}
            title={
              member.role ? `${member.name} (${member.role})` : member.name
            }
            className="inline-flex rounded-full ring-2 ring-surface"
          >
            <UserAvatar
              userId={member.id}
              src={member.avatarUrl}
              name={member.name}
              size={size}
            />
          </span>
        ))}
        {overflowCount > 0 && (
          <span
            title={hiddenNames}
            className={cn(
              "inline-flex items-center justify-center rounded-full border border-line bg-surface-muted font-mono font-medium text-ink ring-2 ring-surface",
              badgeSize,
            )}
          >
            +{overflowCount}
          </span>
        )}
      </div>

      {showNames === "compact" && (
        <span className="truncate text-[11px] text-muted" title={allNames}>
          {compactLabel}
        </span>
      )}
    </div>
  );
}
