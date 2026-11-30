export type AuthMode = "login" | "signup" | "reset";

export type LoginCredentials = {
  email: string;
  password: string;
};

export type SignUpPayload = {
  fullName: string;
  organizationName: string;
  email: string;
  password: string;
  inviteToken?: string | null;
};

export type PasswordResetPayload = {
  email: string;
};
