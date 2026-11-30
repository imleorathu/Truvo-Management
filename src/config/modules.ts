export type FieldType =
  | "text"
  | "textarea"
  | "email"
  | "number"
  | "date"
  | "select"
  | "uuid"
  | "url"
  | "checkbox";

export type ModuleField = {
  name: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
};

export type ModuleConfig = {
  title: string;
  description: string;
  table: string;
  columns: { key: string; label: string }[];
  fields: ModuleField[];
  empty: string;
  filterByUser?: boolean;
  readOnly?: boolean;
};

export const modules: Record<string, ModuleConfig> = {
  "my-work": {
    title: "My work",
    description: "Assigned tasks, deadlines, and deliverables in progress",
    table: "tasks",
    columns: [
      { key: "title", label: "Task" },
      { key: "status", label: "Status" },
      { key: "priority", label: "Priority" },
      { key: "due_date", label: "Due date" },
    ],
    fields: [],
    empty: "No tasks are currently assigned to you",
    filterByUser: true,
    readOnly: true,
  },
  "brand-assets": {
    title: "Brand assets",
    description: "Approved brand kits, logos, guidelines, and studio templates",
    table: "creative_assets",
    columns: [
      { key: "title", label: "Asset" },
      { key: "asset_type", label: "Category" },
      { key: "status", label: "Status" },
      { key: "created_at", label: "Updated" },
    ],
    fields: [
      { name: "title", label: "Asset title", required: true },
      {
        name: "asset_type",
        label: "Category",
        type: "select",
        options: ["logo", "brand_guidelines", "typography", "social_template", "presentation", "banner"],
      },
      { name: "asset_url", label: "Asset URL", type: "url" },
      {
        name: "status",
        label: "Status",
        type: "select",
        options: ["approved", "draft", "internal_review", "published"],
      },
    ],
    empty: "Add your first brand asset to build the agency library",
  },
  "activity-logs": {
    title: "Activity logs",
    description: "Workspace audit trail of recorded actions and changes",
    table: "activity_logs",
    columns: [
      { key: "action", label: "Action" },
      { key: "entity_type", label: "Module" },
      { key: "summary", label: "Summary" },
      { key: "created_at", label: "Timestamp" },
    ],
    fields: [],
    empty: "Activity is recorded automatically as the team works",
    readOnly: true,
  },
};
