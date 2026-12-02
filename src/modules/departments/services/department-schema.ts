import { z } from "zod";

export const departmentInput = z
  .object({
    name: z.string().trim().min(1, "Department name is required.").max(120),
    description: z.string().trim().max(1000).default(""),
    leadId: z.string().uuid().nullable().optional(),
    memberIds: z.array(z.string().uuid()).max(500).default([]),
    status: z.enum(["active", "inactive"]).default("active"),
  })
  .strict();

export const departmentChange = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("add_members"),
      memberIds: z.array(z.string().uuid()).min(1).max(500),
    })
    .strict(),
  z
    .object({ action: z.literal("remove_member"), userId: z.string().uuid() })
    .strict(),
  z
    .object({
      action: z.literal("update"),
      memberIds: z.array(z.string().uuid()).max(500).optional(),
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(1000),
      leadId: z.string().uuid().nullable(),
      status: z.enum(["active", "inactive"]),
    })
    .strict(),
]);
