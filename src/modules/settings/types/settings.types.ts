export type SettingsTab =
  | "general"
  | "users"
  | "invitations"
  | "appearance"
  | "security"
  | "integrations"
  | "application";

export type SettingsOptionRow = {
  id: string;
  name: string;
};

export type SettingsMemberRow = {
  id: string;
  user_id: string;
  role: string;
  full_name: string;
  job_title: string | null;
};

export type SettingsIntegrationRow = {
  id: string;
  provider: string;
  status: string;
  updated_at: string;
};

export type SettingsPageData = {
  organizationName: string;
  role: string;
  isAdmin: boolean;
  members: SettingsMemberRow[];
  integrations: SettingsIntegrationRow[];
  departments: SettingsOptionRow[];
  projects: SettingsOptionRow[];
  clients: SettingsOptionRow[];
};
