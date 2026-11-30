import { apiRequest } from "./api-client";

export const tasksApi = {
  list: (projectId?: string) =>
    apiRequest<{ data: Record<string, unknown>[] }>(
      projectId ? `/tasks?projectId=${encodeURIComponent(projectId)}` : "/tasks"
    ),
  create: (payload: {
    projectId?: string;
    title: string;
    description?: string;
    assigneeId?: string;
    status?: string;
    priority?: string;
    estimatedHours?: number;
    clientVisible?: boolean;
  }) => apiRequest<{ id: string }>("/tasks", { method: "POST", body: payload }),
};
