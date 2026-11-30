import { z } from "zod";

export const projectStatusValues = [
  "planning",
  "active",
  "on_hold",
  "in_review",
  "completed",
  "archived",
] as const;

export const createProjectSchema = z.object({
  title: z.string().trim().min(2, "Project title is required.").max(160),
  description: z.string().trim().max(4000).optional(),
  status: z.enum(projectStatusValues).default("planning"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  budget: z.number().nonnegative().nullable().optional(),
});
