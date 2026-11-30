export type ProjectViewMode = "kanban" | "list" | "table" | "calendar" | "gantt";

export type ProjectRecord = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  client_id: string | null;
  department_id: string | null;
  manager_id: string | null;
  start_date: string | null;
  due_date: string | null;
  budget: number | null;
  archived: boolean;
  created_at: string;
};

export type ProjectOption = { id: string; name: string };

export type ProjectTemplateRecord = {
  id: string;
  name: string;
  default_tasks: string[];
};

export type ProjectsPageData = {
  projects: ProjectRecord[];
  clients: ProjectOption[];
  departments: ProjectOption[];
  members: ProjectOption[];
  templates: ProjectTemplateRecord[];
};

export type ProjectDetailData = {
  project: ProjectRecord & { client_name: string | null };
  tasks: {
    id: string;
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
    estimated_hours: number | null;
  }[];
  milestones: {
    id: string;
    title: string;
    due_date: string | null;
    status: string;
  }[];
  files: {
    id: string;
    file_name: string;
    mime_type: string | null;
  }[];
  comments: {
    id: string;
    body: string;
    created_at: string;
    author_name: string;
  }[];
  projectMembers: {
    id: string;
    project_role: string;
    full_name: string;
    job_title: string | null;
  }[];
  orgMembers: ProjectOption[];
  totalInvoiced: number;
  totalExpenses: number;
};
