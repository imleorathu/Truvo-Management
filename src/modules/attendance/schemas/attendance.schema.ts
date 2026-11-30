import { z } from "zod";

export const clockInSchema = z.object({
  mode: z.enum(["present", "remote"]).default("present"),
  notes: z.string().trim().max(400).optional(),
  timezone: z.string().trim().min(2).max(64).default("Asia/Colombo"),
});

export const correctionSchema = z.object({
  recordId: z.string().uuid("Invalid attendance record."),
  correctionNote: z
    .string()
    .trim()
    .min(5, "Please describe the reason for the attendance correction.")
    .max(500),
});
