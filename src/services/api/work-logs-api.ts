import { apiRequest } from "./api-client";

export const workLogsApi = {
  list: () => apiRequest<{ data: Record<string, unknown>[] }>("/work-logs"),
  create: (payload: {
    projectId?: string;
    taskId?: string;
    description: string;
    durationMinutes: number;
    billable?: boolean;
  }) => apiRequest<{ id: string }>("/work-logs", { method: "POST", body: payload }),
};
