export type ChecklistCommentRecord = {
  id: string;
  checklistItemId: string;
  taskId: string;
  assignedUserId: string;
  authorUserId: string;
  authorName: string;
  authorAvatarUrl?: string | null;
  actionType: "completed" | "reopened" | "comment";
  commentText: string;
  createdAt: string;
};

export type MyWorkChecklistItem = {
  id: string;
  taskId: string;
  title: string;
  position: number;
  isCompleted: boolean;
  completedBy: string | null;
  completedByName: string | null;
  completedAt: string | null;
  comments: ChecklistCommentRecord[];
};

export type ChecklistProgressSummary = {
  completedCount: number;
  totalCount: number;
  remainingCount: number;
  percentage: number;
  allCompleted: boolean;
};

export type MyWorkAssigneeStatus = "pending" | "in_progress" | "completed";

export type MyWorkAssignee = {
  id: string;
  name: string;
  avatarUrl?: string | null;
  status: MyWorkAssigneeStatus;
  completedAt?: string | null;
};

export type MyWorkTask = {
  assignees?: MyWorkAssignee[];
  id: string;
  projectId: string;
  projectTitle: string;
  title: string;
  description: string | null;
  status: string;
  myAssignmentStatus: MyWorkAssigneeStatus;
  myCompletedAt: string | null;
  completedAssigneesCount: number;
  totalAssigneesCount: number;
  priority: string;
  dueDate: string | null;
  createdAt: string;
  completedAt: string | null;
  completedBy: string | null;
  checklist: MyWorkChecklistItem[];
  progress: ChecklistProgressSummary;
};
