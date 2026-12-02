export type DepartmentMember = {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  role: string;
  designation: string | null;
  department_id: string | null;
  department_name: string | null;
  joined_at: string | null;
  active: boolean;
};

export type Department = {
  id: string;
  name: string;
  description: string | null;
  lead_id: string | null;
  lead_name: string | null;
  status: "active" | "inactive";
  created_at: string;
  member_count: number;
  active_member_count: number;
  can_manage: boolean;
  can_delete: boolean;
  members: DepartmentMember[];
};
