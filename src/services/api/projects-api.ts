import { apiRequest } from "./api-client";

export const projectsApi = {
  list: () => apiRequest<{ data: Record<string, unknown>[] }>("/projects"),
  create: (payload: {
    name: string;
    code?: string;
    description?: string;
    clientId?: string;
    departmentId?: string;
    status?: string;
    priority?: string;
    budget?: number;
    clientVisible?: boolean;
  }) => apiRequest<{ id: string }>("/projects", { method: "POST", body: payload }),
};
