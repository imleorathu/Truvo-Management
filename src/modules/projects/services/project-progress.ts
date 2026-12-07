import { resolveAssigneeStatus } from "@/modules/my-work/services/assignment-completion";
import type { AssigneeCompletionRecord } from "@/modules/my-work/services/assignment-completion";
import type {
  ProjectMemberProgressRow,
  ProjectTeamCompletionOverview,
} from "../types/project.types";

type TaskLike = {
  id: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  assignee_id?: string | null;
  assignee_ids?: string[];
};

type MemberLike = {
  userId: string;
  fullName: string;
  avatarUrl?: string | null;
  role?: string | null;
};

/**
 * Pure, deterministic project progress calculator backed by actual database records.
 * Separates Task Completion, Assignment Completion, and Member Completion without
 * double-counting multi-assignee tasks and without counting unassigned members as completed.
 */
export function computeProjectTeamCompletion({
  tasks,
  projectMembers,
  memberLookup,
  assigneeCompletions,
  assigneeInProgress,
  todayIso,
}: {
  tasks: TaskLike[];
  projectMembers: MemberLike[];
  memberLookup: Map<string, MemberLike>;
  assigneeCompletions: Map<string, Map<string, AssigneeCompletionRecord>>;
  assigneeInProgress?: Map<string, Set<string>>;
  todayIso: string;
}): ProjectTeamCompletionOverview {
  // Exclude cancelled tasks from progress denominators
  const eligibleTasks = tasks.filter((t) => t.status !== "cancelled");
  const totalTasks = eligibleTasks.length;
  const completedTasks = eligibleTasks.filter((t) => t.status === "completed").length;
  const inProgressTasks = eligibleTasks.filter((t) =>
    ["in_progress", "internal_review", "client_review", "revision"].includes(
      t.status,
    ),
  ).length;
  const pendingTasks = Math.max(0, totalTasks - completedTasks - inProgressTasks);
  const overdueTasks = eligibleTasks.filter(
    (t) => t.status !== "completed" && Boolean(t.due_date) && t.due_date! < todayIso,
  ).length;
  const taskCompletionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Collect all project members + any member assigned a task in this project
  const memberSet = new Map<string, MemberLike>();
  for (const pm of projectMembers) {
    memberSet.set(pm.userId, pm);
  }

  let totalAssignments = 0;
  let completedAssignments = 0;

  const tasksByMember = new Map<
    string,
    Array<{
      id: string;
      title: string;
      status: string;
      priority: string;
      due_date: string | null;
      memberStatus: "pending" | "in_progress" | "completed";
    }>
  >();

  for (const t of eligibleTasks) {
    const uidSet = new Set<string>(t.assignee_ids ?? []);
    if (t.assignee_id) uidSet.add(t.assignee_id);
    const perUserDone = assigneeCompletions.get(t.id);
    const inProgUsers = assigneeInProgress?.get(t.id);

    for (const uid of uidSet) {
      if (!memberSet.has(uid)) {
        const found = memberLookup.get(uid);
        memberSet.set(
          uid,
          found ?? { userId: uid, fullName: "Team member", avatarUrl: null, role: null },
        );
      }

      const memberStatus = resolveAssigneeStatus({
        taskStatus: t.status,
        userCompletedAt: perUserDone?.get(uid)?.completedAt ?? null,
        userChecklistCompletedCount: inProgUsers?.has(uid) ? 1 : 0,
        totalAssignees: uidSet.size,
      });

      totalAssignments++;
      if (memberStatus === "completed") completedAssignments++;

      const list = tasksByMember.get(uid) ?? [];
      list.push({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        due_date: t.due_date,
        memberStatus,
      });
      tasksByMember.set(uid, list);
    }
  }

  const assignmentCompletionPct =
    totalAssignments > 0
      ? Math.round((completedAssignments / totalAssignments) * 100)
      : 0;

  const memberProgress: ProjectMemberProgressRow[] = Array.from(
    memberSet.values(),
  ).map((m) => {
    const mTasks = tasksByMember.get(m.userId) ?? [];
    const assigned = mTasks.length;
    const completed = mTasks.filter((x) => x.memberStatus === "completed").length;
    const inProgress = mTasks.filter((x) => x.memberStatus === "in_progress").length;
    const pending = assigned - completed - inProgress;
    const pct = assigned > 0 ? Math.round((completed / assigned) * 100) : 0;

    let status: ProjectMemberProgressRow["status"];
    if (assigned === 0) {
      status = "unassigned";
    } else if (completed === assigned) {
      status = "completed";
    } else if (completed > 0 || inProgress > 0) {
      status = "in_progress";
    } else {
      status = "not_started";
    }

    return {
      userId: m.userId,
      fullName: m.fullName,
      avatarUrl: m.avatarUrl ?? null,
      role: m.role ?? null,
      assignedTasks: assigned,
      completedTasks: completed,
      inProgressTasks: inProgress,
      pendingTasks: pending,
      completionPct: pct,
      status,
      tasks: mTasks,
    };
  });

  // Sort: assigned members with highest completion first, unassigned last
  const rank = { completed: 0, in_progress: 1, not_started: 2, unassigned: 3 };
  memberProgress.sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    if (b.completionPct !== a.completionPct) return b.completionPct - a.completionPct;
    return a.fullName.localeCompare(b.fullName);
  });

  const membersWithWork = memberProgress.filter((m) => m.assignedTasks > 0).length;
  const completedMembers = memberProgress.filter((m) => m.status === "completed").length;
  const inProgressMembers = memberProgress.filter((m) => m.status === "in_progress").length;
  const notStartedMembers = memberProgress.filter((m) => m.status === "not_started").length;
  const unassignedMembers = memberProgress.filter((m) => m.status === "unassigned").length;
  const memberCompletionPct =
    membersWithWork > 0 ? Math.round((completedMembers / membersWithWork) * 100) : 0;

  return {
    totalProjectMembers: memberProgress.length,
    membersWithWork,
    completedMembers,
    inProgressMembers,
    notStartedMembers,
    unassignedMembers,
    memberCompletionPct,
    totalTasks,
    completedTasks,
    inProgressTasks,
    pendingTasks,
    overdueTasks,
    taskCompletionPct,
    totalAssignments,
    completedAssignments,
    assignmentCompletionPct,
    members: memberProgress,
  };
}
