import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { BackendEnv } from "../config/env.js";
import {
  createAuthMiddleware,
  verifyCsrfToken,
} from "../middleware/auth.middleware.js";
import {
  changeDepartment,
  listDepartments,
} from "../services/departments/department.service.js";
import { ValidationError } from "../utils/errors.js";

const fields = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).default(""),
  leadId: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "inactive"]).default("active"),
};
const create = z
  .object({
    ...fields,
    memberIds: z.array(z.string().uuid()).max(500).default([]),
  })
  .strict();
const change = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("update"),
      ...fields,
      memberIds: z.array(z.string().uuid()).max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("add_members"),
      memberIds: z.array(z.string().uuid()).min(1).max(500),
    })
    .strict(),
  z
    .object({ action: z.literal("remove_member"), userId: z.string().uuid() })
    .strict(),
]);
function uuid(value: unknown) {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) throw new ValidationError("Invalid department ID.");
  return parsed.data;
}
export async function registerDepartmentRoutes(
  app: FastifyInstance,
  env: BackendEnv,
) {
  const auth = createAuthMiddleware(env);
  const mutation = [
    auth,
    async (request: Parameters<typeof verifyCsrfToken>[0]) =>
      verifyCsrfToken(request),
  ];
  app.get(
    "/api/v1/departments",
    { preHandler: [auth] },
    async (request, reply) => {
      reply.header("Cache-Control", "private, no-store");
      return listDepartments(request.auth!);
    },
  );
  app.get(
    "/api/v1/departments/:departmentId",
    { preHandler: [auth] },
    async (request, reply) => {
      reply.header("Cache-Control", "private, no-store");
      return listDepartments(
        request.auth!,
        uuid((request.params as { departmentId: string }).departmentId),
      );
    },
  );
  app.post(
    "/api/v1/departments",
    { preHandler: mutation },
    async (request, reply) => {
      const parsed = create.safeParse(request.body);
      if (!parsed.success)
        throw new ValidationError(
          "Invalid department information.",
          parsed.error.flatten(),
        );
      const id = await changeDepartment(
        request.auth!,
        "create",
        null,
        parsed.data,
      );
      return reply.status(201).send({ success: true, id });
    },
  );
  app.patch(
    "/api/v1/departments/:departmentId",
    { preHandler: mutation },
    async (request) => {
      const parsed = change.safeParse(request.body);
      if (!parsed.success)
        throw new ValidationError(
          "Invalid department operation.",
          parsed.error.flatten(),
        );
      const id = await changeDepartment(
        request.auth!,
        parsed.data.action,
        uuid((request.params as { departmentId: string }).departmentId),
        parsed.data,
      );
      return { success: true, id };
    },
  );
  app.delete(
    "/api/v1/departments",
    { preHandler: mutation },
    async (request) => {
      const id = await changeDepartment(
        request.auth!,
        "delete",
        uuid((request.query as { id: string }).id),
        {},
      );
      return { success: true, id };
    },
  );
}
