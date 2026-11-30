import { apiRequest } from "./api-client";

export const reportsApi = {
  summary: () =>
    apiRequest<{
      projects: Record<string, unknown>;
      tasks: Record<string, unknown>;
      time: Record<string, unknown>;
    }>("/reports/summary"),
};
