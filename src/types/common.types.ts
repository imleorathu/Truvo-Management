export type UserRole =
  | "owner"
  | "admin"
  | "project_manager"
  | "department_manager"
  | "account_manager"
  | "finance_manager"
  | "member"
  | "freelancer"
  | "client";

export type SelectOption = {
  id: string;
  name: string;
};

export type SearchResult = {
  id: string;
  type: string;
  title: string;
  subtitle: string | null;
  href: string;
};

export type DatePreset = "all" | "today" | "week" | "month" | "year" | "custom";
