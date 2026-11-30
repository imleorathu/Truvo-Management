import { apiRequest } from "./api-client";

export const attendanceApi = {
  list: () => apiRequest<{ data: Record<string, unknown>[] }>("/attendance"),
  checkIn: (payload: { workMode?: "office" | "remote" | "hybrid"; notes?: string } = {}) =>
    apiRequest<{ ok: boolean; status: string }>("/attendance/check-in", {
      method: "POST",
      body: payload,
    }),
};
