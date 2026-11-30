import { z } from "zod";

export const taskStatusValues = [
  "backlog",
  "todo",
  "in_progress",
  "internal_review",
  "client_review",
  "revision",
  "approved",
  "completed",
  "blocked",
] as const;

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required.").max(180),
  project_id: z.string().uuid("Select a project."),
  status: z.enum(taskStatusValues).default("todo"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});
