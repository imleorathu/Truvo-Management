export type TaskViewMode = "kanban" | "list" | "table";

export type TaskRecord = {
  id: string;
  project_id: string;
  parent_task_id: string | null;
  depends_on_task_id: string | null;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  assignee_id: string | null;
  assignee_ids?: string[];
  completed_assignee_ids?: string[];
  in_progress_assignee_ids?: string[];
  reviewer_id: string | null;
  start_date: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  recurring_rule: string | null;
  tags: string[];
  created_at: string;
};

export type TaskChecklistItem = {
  id: string;
  task_id: string;
  title: string;
  completed: boolean;
};

export type TaskCommentItem = {
  author_user_id?: string | null;
  id: string;
  entity_id: string;
  body: string;
  created_at: string;
  author_name: string;
  author_avatar_url?: string | null;
};

export type TaskChecklistCompletionItem = {
  id: string;
  checklist_item_id: string;
  task_id: string;
  assigned_user_id: string;
  is_completed: boolean;
  completed_by: string | null;
  completed_at: string | null;
};

export type TaskChecklistCommentItem = {
  id: string;
  checklist_item_id: string;
  task_id: string;
  assigned_user_id: string;
  author_user_id: string;
  author_name: string;
  author_avatar_url?: string | null;
  action_type: string;
  comment_text: string;
  created_at: string;
};

export type TasksPageData = {
  tasks: TaskRecord[];
  projects: { id: string; title: string }[];
  members: { id: string; name: string; role?: string; avatarUrl?: string | null }[];
  checklists: TaskChecklistItem[];
  checklistCompletions: TaskChecklistCompletionItem[];
  checklistComments: TaskChecklistCommentItem[];
  comments: TaskCommentItem[];
};
