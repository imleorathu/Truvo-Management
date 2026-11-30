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
  id: string;
  entity_id: string;
  body: string;
  created_at: string;
  author_name: string;
};

export type TasksPageData = {
  tasks: TaskRecord[];
  projects: { id: string; title: string }[];
  members: { id: string; name: string }[];
  checklists: TaskChecklistItem[];
  comments: TaskCommentItem[];
};
