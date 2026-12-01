import { apiRequest } from "./api-client";

export interface AuthSessionResponse {
  user: { id: string; email: string; fullName: string | null };
  organizationId: string;
  role: string;
  csrfToken?: string;
}

export const authApi = {
  me: () => apiRequest<AuthSessionResponse>("/auth/me"),
  login: (payload: { email: string; password: string }) =>
    apiRequest<AuthSessionResponse>("/auth/login", { method: "POST", body: payload }),
  signup: (payload: {
    email: string;
    password: string;
    fullName: string;
    organizationName?: string;
    inviteToken?: string;
  }) => apiRequest<AuthSessionResponse>("/auth/signup", { method: "POST", body: payload }),
  logout: () => apiRequest<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  peekInvite: (token: string) =>
    apiRequest<{ valid: boolean; email?: string; role?: string; organizationName?: string }>(
      `/auth/invite?token=${encodeURIComponent(token)}`
    ),
};
