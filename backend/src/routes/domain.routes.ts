import { hasOrganizationWideOwnerAccess } from "../services/owner-visibility.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { BackendEnv } from "../config/env.js";
import {
  executeStatement,
  queryRows,
  withTransaction,
} from "../config/oracle.js";
import {
  canViewFinanceRole,
  createAuthMiddleware,
  isProjectLeaderRole,
  requireInternalUser,
  requireRole,
  verifyCsrfToken,
} from "../middleware/auth.middleware.js";
import {
  OciObjectStorageService,
  buildTenantObjectKey,
  validateUploadMetadata,
} from "../services/storage/oci-object-storage.service.js";
import { generateId } from "../utils/crypto.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(255),
  code: z.string().trim().max(64).optional(),
  description: z.string().max(10000).optional(),
  clientId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional(),
  memberIds: z.array(z.string().uuid()).max(500).default([]),
  status: z
    .enum(["planning", "active", "on_hold", "completed", "archived"])
    .default("active"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  budget: z.number().min(0).default(0),
  clientVisible: z.boolean().default(false),
});

const projectMemberBodySchema = z.object({
  userId: z.string().uuid(),
  projectRole: z.string().trim().min(1).max(64).default("contributor"),
});

const createTaskSchema = z.object({
  projectId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(255),
  description: z.string().max(10000).optional(),
  assigneeId: z.string().uuid().optional(),
  assigneeIds: z.array(z.string().uuid()).max(100).default([]),
  status: z
    .enum(["todo", "in_progress", "in_review", "done", "blocked"])
    .default("todo"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  estimatedHours: z.number().min(0).max(10000).optional(),
  clientVisible: z.boolean().default(false),
});

const checkInSchema = z.object({
  workMode: z.enum(["office", "remote", "hybrid"]).default("office"),
  notes: z.string().max(1000).optional(),
});

const workLogSchema = z.object({
  projectId: z.string().uuid().optional(),
  taskId: z.string().uuid().optional(),
  description: z.string().trim().min(1).max(1000),
  durationMinutes: z.number().int().min(1).max(1440),
  billable: z.boolean().default(true),
});

export async function registerDomainRoutes(
  app: FastifyInstance,
  env: BackendEnv,
) {
  const requireAuth = createAuthMiddleware(env);
  const enforceCsrf = async (
    request: Parameters<typeof verifyCsrfToken>[0],
  ) => {
    verifyCsrfToken(request);
  };
  const storage = new OciObjectStorageService(env);

  // 1. Users & Team Directory (internal agency members only)
  app.get(
    "/api/v1/users",
    { preHandler: [requireAuth, requireInternalUser] },
    async (request) => {
      const rows = await queryRows(
        `SELECT p.id, p.email, p.full_name, p.avatar_url, p.job_title, m.role, m.department_id, m.status
         FROM memberships m
         JOIN profiles p ON p.id = m.user_id
        WHERE m.organization_id = :organizationId
          AND (:ownerRead = 1 OR m.status = 'active')
          AND p.deleted_at IS NULL
        ORDER BY p.full_name ASC`,
        {
          organizationId: request.auth!.organizationId,
          ownerRead: hasOrganizationWideOwnerAccess(request.auth!) ? 1 : 0,
        },
      );
      return { data: rows };
    },
  );

  app.delete(
    "/api/v1/users/:userId",
    { preHandler: [requireAuth, enforceCsrf, requireRole("admin")] },
    async (request) => {
      const targetUserId = (request.params as { userId: string }).userId;
      const actor = request.auth!;
      if (targetUserId === actor.userId) {
        throw new ValidationError("You cannot delete your own account.");
      }

      const targetRows = await queryRows<{ ROLE: string; EMAIL: string }>(
        `SELECT m.role, p.email
           FROM memberships m
           JOIN profiles p ON p.id = m.user_id
          WHERE m.organization_id = :organizationId AND m.user_id = :targetUserId`,
        { organizationId: actor.organizationId, targetUserId },
      );
      const target = targetRows[0];
      if (!target) {
        throw new NotFoundError("User not found in your organization.");
      }
      if (target.ROLE === "owner") {
        throw new ValidationError(
          "Owner accounts cannot be deleted without ownership transfer.",
        );
      }
      if (actor.role === "admin" && target.ROLE === "admin") {
        throw new ValidationError("Admins cannot delete other Admins.");
      }

      await withTransaction(async (connection) => {
        await connection.execute(
          `UPDATE projects SET lead_id = NULL WHERE organization_id = :organizationId AND lead_id = :targetUserId`,
          { organizationId: actor.organizationId, targetUserId },
        );
        await connection.execute(
          `UPDATE tasks SET assignee_id = NULL WHERE organization_id = :organizationId AND assignee_id = :targetUserId`,
          { organizationId: actor.organizationId, targetUserId },
        );
        await connection.execute(
          `DELETE FROM task_assignments WHERE organization_id = :organizationId AND assigned_user_id = :targetUserId`,
          { organizationId: actor.organizationId, targetUserId },
        );
        await connection.execute(
          `DELETE FROM notifications WHERE organization_id = :organizationId AND user_id = :targetUserId`,
          { organizationId: actor.organizationId, targetUserId },
        );
        await connection.execute(
          `DELETE FROM memberships WHERE organization_id = :organizationId AND user_id = :targetUserId`,
          { organizationId: actor.organizationId, targetUserId },
        );
        await connection.execute(
          `DELETE FROM user_sessions WHERE user_id = :targetUserId`,
          { targetUserId },
        );
        await connection.execute(
          `DELETE FROM auth_users
            WHERE id = :targetUserId
              AND NOT EXISTS (SELECT 1 FROM memberships WHERE user_id = :targetUserId)`,
          { targetUserId },
        );
        await connection.execute(
          `INSERT INTO activity_logs (id, organization_id, actor_id, action, entity_type, entity_id, metadata)
           VALUES (:id, :organizationId, :actorId, 'user.deleted', 'user', :targetUserId, :metadata)`,
          {
            id: generateId(),
            organizationId: actor.organizationId,
            actorId: actor.userId,
            targetUserId,
            metadata: JSON.stringify({
              deleted_user_id: targetUserId,
              deleted_email: target.EMAIL,
              deleted_role: target.ROLE,
              actor_role: actor.role,
            }),
          },
        );
      });

      return {
        ok: true,
        deletedUserId: targetUserId,
        message: "User successfully deleted.",
      };
    },
  );

  // 2. Organizations & Workspaces
  app.get(
    "/api/v1/organizations",
    { preHandler: [requireAuth] },
    async (request) => {
      const rows = await queryRows(
        `SELECT o.id, o.name, o.slug, o.logo_url, o.currency, o.timezone, m.role
         FROM memberships m
         JOIN organizations o ON o.id = m.organization_id
        WHERE m.user_id = :userId AND m.status = 'active'`,
        { userId: request.auth!.userId },
      );
      return { data: rows };
    },
  );

  app.get(
    "/api/v1/workspaces",
    { preHandler: [requireAuth] },
    async (request) => {
      const rows = await queryRows(
        `SELECT o.id, o.name, o.slug, o.currency, o.timezone, m.role
         FROM organizations o
         JOIN memberships m ON m.organization_id = o.id
        WHERE o.id = :organizationId AND m.user_id = :userId`,
        {
          organizationId: request.auth!.organizationId,
          userId: request.auth!.userId,
        },
      );
      return { data: rows[0] ?? null };
    },
  );

  // 4. Projects (Role-scoped visibility + finance column isolation)
  app.get(
    "/api/v1/projects",
    { preHandler: [requireAuth] },
    async (request) => {
      const { role, organizationId, userId } = request.auth!;
      const isClient = role === "client";
      const isLeader = isProjectLeaderRole(role) || role === "finance_manager";
      const showFinance = canViewFinanceRole(role);

      if (isClient) {
        const rows = await queryRows(
          `SELECT p.id, p.name, p.code, p.status, p.priority, p.progress, p.due_date, p.client_id
           FROM projects p
           JOIN client_users cu ON cu.client_id = p.client_id AND cu.organization_id = p.organization_id
          WHERE p.organization_id = :organizationId
            AND cu.user_id = :userId
            AND p.client_visible = 1
          ORDER BY p.updated_at DESC`,
          { organizationId, userId },
        );
        return { data: rows };
      }

      const financeCols = showFinance ? ", p.budget, p.spent" : "";
      const visibilityFilter = isLeader
        ? ""
        : ` AND (
            p.lead_id = :userId
            OR EXISTS (
              SELECT 1 FROM project_members pm
               WHERE pm.project_id = p.id
                 AND pm.organization_id = p.organization_id
                 AND pm.user_id = :userId
            )
          )`;
      const rows = await queryRows(
        `SELECT p.id, p.name, p.code, p.status, p.priority${financeCols}, p.progress, p.start_date, p.due_date, p.client_id, p.department_id
         FROM projects p
        WHERE p.organization_id = :organizationId${visibilityFilter}
        ORDER BY p.updated_at DESC`,
        isLeader ? { organizationId } : { organizationId, userId },
      );
      return { data: rows };
    },
  );

  app.post(
    "/api/v1/projects",
    { preHandler: [requireAuth, enforceCsrf, requireRole("manager")] },
    async (request, reply) => {
      const parsed = createProjectSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError(
          "Invalid project payload",
          parsed.error.flatten(),
        );
      }
      const organizationId = request.auth!.organizationId;
      const actorId = request.auth!.userId;
      const managerId = parsed.data.managerId ?? actorId;
      const requestedIds = Array.from(new Set(parsed.data.memberIds));
      const candidateIds = Array.from(
        new Set([actorId, managerId, ...requestedIds]),
      );

      const id = generateId();
      await withTransaction(async (conn) => {
        // Validate every selected member is an active internal member of the same organization
        const validSet = new Set<string>([actorId]);
        for (const uid of candidateIds) {
          if (uid === actorId) continue;
          const check = await conn.execute<{ USER_ID: string; ROLE: string }>(
            `SELECT user_id, role
               FROM memberships
              WHERE organization_id = :organizationId
                AND user_id = :userId`,
            { organizationId, userId: uid },
          );
          const row = check.rows?.[0];
          if (!row || String(row.ROLE).toLowerCase() === "client") {
            throw new ValidationError(
              "Selected user is not an authorized internal team member.",
            );
          }
          validSet.add(uid);
        }

        await conn.execute(
          `INSERT INTO projects (
             id, organization_id, client_id, department_id, lead_id, name, code,
             description, status, priority, budget, client_visible
           ) VALUES (
             :id, :organizationId, :clientId, :departmentId, :leadId, :name, :code,
             :description, :status, :priority, :budget, :clientVisible
           )`,
          {
            id,
            organizationId,
            clientId: parsed.data.clientId ?? null,
            departmentId: parsed.data.departmentId ?? null,
            leadId: managerId,
            name: parsed.data.name,
            code: parsed.data.code ?? null,
            description: parsed.data.description ?? null,
            status: parsed.data.status,
            priority: parsed.data.priority,
            budget: parsed.data.budget,
            clientVisible: parsed.data.clientVisible ? 1 : 0,
          },
        );

        for (const uid of validSet) {
          const projectRole =
            uid === managerId || uid === actorId
              ? "project_manager"
              : "contributor";
          await conn.execute(
            `MERGE INTO project_members dst
             USING (SELECT :projectId AS project_id, :userId AS user_id FROM dual) src
                ON (dst.project_id = src.project_id AND dst.user_id = src.user_id)
             WHEN MATCHED THEN
               UPDATE SET dst.project_role = :projectRole, dst.status = 'active', dst.added_by = :addedBy
             WHEN NOT MATCHED THEN
               INSERT (id, organization_id, project_id, user_id, project_role, added_by, status)
               VALUES (:memberRowId, :organizationId, :projectId, :userId, :projectRole, :addedBy, 'active')`,
            {
              memberRowId: generateId(),
              organizationId,
              projectId: id,
              userId: uid,
              projectRole,
              addedBy: actorId,
            },
          );
        }
      });

      return reply.status(201).send({
        id,
        ...parsed.data,
        memberIds: candidateIds,
      });
    },
  );

  app.get(
    "/api/v1/projects/:projectId/members",
    { preHandler: [requireAuth, requireInternalUser] },
    async (request) => {
      const { projectId } = request.params as { projectId: string };
      const { organizationId, userId, role } = request.auth!;
      const isLeader = isProjectLeaderRole(role);

      const projects = await queryRows<{ ID: string; LEAD_ID: string | null }>(
        `SELECT id, lead_id
           FROM projects
          WHERE id = :projectId
            AND organization_id = :organizationId`,
        { projectId, organizationId },
      );
      if (!projects.length) {
        throw new NotFoundError("Project not found");
      }

      if (!isLeader && projects[0].LEAD_ID !== userId) {
        const access = await queryRows<{ CNT: number }>(
          `SELECT COUNT(1) AS cnt
             FROM project_members
            WHERE organization_id = :organizationId
              AND project_id = :projectId
              AND user_id = :userId
              AND status = 'active'`,
          { organizationId, projectId, userId },
        );
        if (!access.length || Number(access[0].CNT) === 0) {
          throw new NotFoundError("Project not found");
        }
      }

      const rows = await queryRows(
        `SELECT pm.id, pm.user_id, pm.project_role, pm.status, pm.created_at,
                pr.full_name, pr.job_title, pr.avatar_url,
                u.email, m.role AS org_role
           FROM project_members pm
           JOIN profiles pr ON pr.id = pm.user_id
           LEFT JOIN auth_users u ON u.id = pm.user_id
           LEFT JOIN memberships m
             ON m.user_id = pm.user_id
            AND m.organization_id = pm.organization_id
          WHERE pm.organization_id = :organizationId
            AND pm.project_id = :projectId
            AND pm.status = 'active'
          ORDER BY pm.created_at ASC`,
        { organizationId, projectId },
      );
      return { members: rows };
    },
  );

  app.post(
    "/api/v1/projects/:projectId/members",
    { preHandler: [requireAuth, enforceCsrf, requireRole("manager")] },
    async (request, reply) => {
      const { projectId } = request.params as { projectId: string };
      const parsed = projectMemberBodySchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError(
          "Invalid project member payload",
          parsed.error.flatten(),
        );
      }
      const { organizationId, userId: actorId } = request.auth!;

      await withTransaction(async (conn) => {
        const proj = await conn.execute<{ ID: string }>(
          `SELECT id FROM projects WHERE id = :projectId AND organization_id = :organizationId`,
          { projectId, organizationId },
        );
        if (!proj.rows?.length) throw new NotFoundError("Project not found");

        const mem = await conn.execute<{ ROLE: string }>(
          `SELECT role FROM memberships WHERE organization_id = :organizationId AND user_id = :userId`,
          { organizationId, userId: parsed.data.userId },
        );
        if (
          !mem.rows?.length ||
          String(mem.rows[0].ROLE).toLowerCase() === "client"
        ) {
          throw new ValidationError(
            "Selected user is not an authorized internal team member.",
          );
        }

        await conn.execute(
          `MERGE INTO project_members dst
           USING (SELECT :projectId AS project_id, :userId AS user_id FROM dual) src
              ON (dst.project_id = src.project_id AND dst.user_id = src.user_id)
           WHEN MATCHED THEN
             UPDATE SET dst.project_role = :projectRole, dst.status = 'active', dst.added_by = :addedBy
           WHEN NOT MATCHED THEN
             INSERT (id, organization_id, project_id, user_id, project_role, added_by, status)
             VALUES (:memberRowId, :organizationId, :projectId, :userId, :projectRole, :addedBy, 'active')`,
          {
            memberRowId: generateId(),
            organizationId,
            projectId,
            userId: parsed.data.userId,
            projectRole: parsed.data.projectRole,
            addedBy: actorId,
          },
        );
      });

      return reply.status(201).send({ success: true });
    },
  );

  app.delete(
    "/api/v1/projects/:projectId/members",
    { preHandler: [requireAuth, enforceCsrf, requireRole("manager")] },
    async (request) => {
      const { projectId } = request.params as { projectId: string };
      const targetUserId = String(
        (request.query as { userId?: string })?.userId ?? "",
      ).trim();
      if (!z.string().uuid().safeParse(targetUserId).success) {
        throw new ValidationError("Valid userId query parameter is required.");
      }
      const { organizationId } = request.auth!;

      await executeStatement(
        `DELETE FROM project_members
          WHERE organization_id = :organizationId
            AND project_id = :projectId
            AND user_id = :targetUserId`,
        { organizationId, projectId, targetUserId },
      );
      return { success: true, removedUserId: targetUserId };
    },
  );

  // 5. Tasks (Strict role + assignment + client isolation)
  app.get("/api/v1/tasks", { preHandler: [requireAuth] }, async (request) => {
    const projectId = (request.query as { projectId?: string })?.projectId;
    const isLeader = isProjectLeaderRole(request.auth!.role);
    const isClient = request.auth!.role === "client";

    const rows = await queryRows(
      `SELECT t.id, t.project_id, t.assignee_id, t.title, t.status, t.priority, t.estimated_hours, t.due_date, t.updated_at
         FROM tasks t
        WHERE t.organization_id = :organizationId
          AND (:projectId IS NULL OR t.project_id = :projectId)
          AND (
            :isLeader = 1
            OR (
              :isClient = 1
              AND t.client_visible = 1
              AND EXISTS (
                SELECT 1
                  FROM projects p
                  JOIN client_users cu
                    ON cu.client_id = p.client_id
                   AND cu.organization_id = p.organization_id
                 WHERE p.id = t.project_id
                   AND p.organization_id = t.organization_id
                   AND cu.user_id = :userId
              )
            )
            OR (
              :isClient = 0 AND (
                t.assignee_id = :userId
                OR EXISTS (
                  SELECT 1 FROM task_assignments ta
                   WHERE ta.task_id = t.id
                     AND ta.organization_id = t.organization_id
                     AND ta.assigned_user_id = :userId
                )
              )
            )
          )
        ORDER BY t.position ASC, t.updated_at DESC`,
      {
        organizationId: request.auth!.organizationId,
        projectId: projectId ?? null,
        userId: request.auth!.userId,
        isLeader: isLeader ? 1 : 0,
        isClient: isClient ? 1 : 0,
      },
    );
    return { data: rows };
  });

  app.get(
    "/api/v1/tasks/:taskId",
    { preHandler: [requireAuth] },
    async (request) => {
      const taskId = (request.params as { taskId: string }).taskId;
      const isLeader = isProjectLeaderRole(request.auth!.role);
      const isClient = request.auth!.role === "client";

      const rows = await queryRows(
        `SELECT t.id, t.project_id, t.assignee_id, t.title, t.description, t.status, t.priority, t.estimated_hours, t.due_date, t.updated_at
         FROM tasks t
        WHERE t.id = :taskId
          AND t.organization_id = :organizationId
          AND (
            :isLeader = 1
            OR (
              :isClient = 1
              AND t.client_visible = 1
              AND EXISTS (
                SELECT 1
                  FROM projects p
                  JOIN client_users cu
                    ON cu.client_id = p.client_id
                   AND cu.organization_id = p.organization_id
                 WHERE p.id = t.project_id
                   AND p.organization_id = t.organization_id
                   AND cu.user_id = :userId
              )
            )
            OR (
              :isClient = 0 AND (
                t.assignee_id = :userId
                OR EXISTS (
                  SELECT 1 FROM task_assignments ta
                   WHERE ta.task_id = t.id
                     AND ta.organization_id = t.organization_id
                     AND ta.assigned_user_id = :userId
                )
              )
            )
          )`,
        {
          taskId,
          organizationId: request.auth!.organizationId,
          userId: request.auth!.userId,
          isLeader: isLeader ? 1 : 0,
          isClient: isClient ? 1 : 0,
        },
      );
      if (!rows[0]) {
        throw new NotFoundError("Task not found or access denied");
      }
      return { data: rows[0] };
    },
  );

  app.post(
    "/api/v1/tasks",
    { preHandler: [requireAuth, enforceCsrf, requireRole("manager")] },
    async (request, reply) => {
      const parsed = createTaskSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError(
          "Invalid task payload",
          parsed.error.flatten(),
        );
      }
      const allAssigneeIds = Array.from(
        new Set([
          ...(parsed.data.assigneeId ? [parsed.data.assigneeId] : []),
          ...(parsed.data.assigneeIds ?? []),
        ]),
      );
      const primaryAssigneeId = allAssigneeIds[0] ?? null;

      const id = generateId();
      await withTransaction(async (connection) => {
        await connection.execute(
          `INSERT INTO tasks (
             id, organization_id, project_id, assignee_id, reporter_id,
             title, description, status, priority, estimated_hours, client_visible
           ) VALUES (
             :id, :organizationId, :projectId, :assigneeId, :reporterId,
             :title, :description, :status, :priority, :estimatedHours, :clientVisible
           )`,
          {
            id,
            organizationId: request.auth!.organizationId,
            projectId: parsed.data.projectId ?? null,
            assigneeId: primaryAssigneeId,
            reporterId: request.auth!.userId,
            title: parsed.data.title,
            description: parsed.data.description ?? null,
            status: parsed.data.status,
            priority: parsed.data.priority,
            estimatedHours: parsed.data.estimatedHours ?? null,
            clientVisible: parsed.data.clientVisible ? 1 : 0,
          },
        );

        for (const uid of allAssigneeIds) {
          await connection.execute(
            `MERGE INTO task_assignments dst
             USING (SELECT :taskId AS task_id, :assignedUserId AS assigned_user_id FROM dual) src
                ON (dst.task_id = src.task_id AND dst.assigned_user_id = src.assigned_user_id)
             WHEN NOT MATCHED THEN
               INSERT (id, organization_id, task_id, assigned_user_id, assigned_by_user_id)
               VALUES (:id, :organizationId, :taskId, :assignedUserId, :assignedBy)`,
            {
              id: generateId(),
              organizationId: request.auth!.organizationId,
              taskId: id,
              assignedUserId: uid,
              assignedBy: request.auth!.userId,
            },
          );
          if (uid !== request.auth!.userId) {
            await connection.execute(
              `INSERT INTO notifications (id, organization_id, user_id, title, body, link_url)
               VALUES (:id, :organizationId, :userId, :title, :body, '/my-work')`,
              {
                id: generateId(),
                organizationId: request.auth!.organizationId,
                userId: uid,
                title: "New task assigned",
                body: `You have been assigned a new task: "${parsed.data.title}" (${parsed.data.priority} priority).`,
              },
            );
          }
        }
      });

      return reply.status(201).send({ id, ...parsed.data });
    },
  );

  // 6. Attendance (internal agency members only)
  app.get(
    "/api/v1/attendance",
    { preHandler: [requireAuth, requireInternalUser] },
    async (request) => {
      const rows = await queryRows(
        `SELECT id, user_id, work_date, check_in_at, check_out_at, status, work_mode, total_minutes, notes
         FROM attendance_records
        WHERE organization_id = :organizationId
        ORDER BY work_date DESC
        ${hasOrganizationWideOwnerAccess(request.auth!) ? "" : "FETCH FIRST 100 ROWS ONLY"}`,
        { organizationId: request.auth!.organizationId },
      );
      return { data: rows };
    },
  );

  app.post(
    "/api/v1/attendance/check-in",
    { preHandler: [requireAuth, enforceCsrf, requireRole("member")] },
    async (request, reply) => {
      const parsed = checkInSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        throw new ValidationError(
          "Invalid attendance check-in payload",
          parsed.error.flatten(),
        );
      }
      const id = generateId();
      await executeStatement(
        `MERGE INTO attendance_records ar
         USING (SELECT :organizationId AS org_id, :userId AS usr_id, TRUNC(SYSDATE) AS w_date FROM DUAL) src
            ON (ar.organization_id = src.org_id AND ar.user_id = src.usr_id AND ar.work_date = src.w_date)
         WHEN MATCHED THEN
           UPDATE SET ar.work_mode = :workMode, ar.notes = :notes, ar.updated_at = SYSTIMESTAMP
         WHEN NOT MATCHED THEN
           INSERT (id, organization_id, user_id, work_date, check_in_at, status, work_mode, notes)
           VALUES (:id, :organizationId, :userId, TRUNC(SYSDATE), SYSTIMESTAMP, 'present', :workMode, :notes)`,
        {
          id,
          organizationId: request.auth!.organizationId,
          userId: request.auth!.userId,
          workMode: parsed.data.workMode,
          notes: parsed.data.notes ?? null,
        },
      );
      return reply.status(201).send({ ok: true, status: "checked_in" });
    },
  );

  // 7. Work Logs (Time Entries — internal agency members only)
  app.get(
    "/api/v1/work-logs",
    { preHandler: [requireAuth, requireInternalUser] },
    async (request) => {
      const rows = await queryRows(
        `SELECT id, project_id, task_id, user_id, description, started_at, ended_at, duration_minutes, billable
         FROM time_entries
        WHERE organization_id = :organizationId
        ORDER BY started_at DESC
        ${hasOrganizationWideOwnerAccess(request.auth!) ? "" : "FETCH FIRST 100 ROWS ONLY"}`,
        { organizationId: request.auth!.organizationId },
      );
      return { data: rows };
    },
  );

  app.post(
    "/api/v1/work-logs",
    { preHandler: [requireAuth, enforceCsrf, requireRole("member")] },
    async (request, reply) => {
      const parsed = workLogSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError(
          "Invalid work log payload",
          parsed.error.flatten(),
        );
      }
      const id = generateId();
      await executeStatement(
        `INSERT INTO time_entries (
           id, organization_id, project_id, task_id, user_id,
           description, started_at, duration_minutes, billable
         ) VALUES (
           :id, :organizationId, :projectId, :taskId, :userId,
           :description, SYSTIMESTAMP, :durationMinutes, :billable
         )`,
        {
          id,
          organizationId: request.auth!.organizationId,
          projectId: parsed.data.projectId ?? null,
          taskId: parsed.data.taskId ?? null,
          userId: request.auth!.userId,
          description: parsed.data.description,
          durationMinutes: parsed.data.durationMinutes,
          billable: parsed.data.billable ? 1 : 0,
        },
      );
      return reply.status(201).send({ id, ...parsed.data });
    },
  );

  // 8. Reports (Executive Aggregates — finance totals restricted to finance roles)
  app.get(
    "/api/v1/reports/summary",
    { preHandler: [requireAuth, requireRole("manager")] },
    async (request) => {
      const showFinance = canViewFinanceRole(request.auth!.role);
      const financeSelect = showFinance
        ? `, NVL(SUM(budget), 0) AS total_budget, NVL(SUM(spent), 0) AS total_spent`
        : "";
      const [projectStats, taskStats, timeStats] = await Promise.all([
        queryRows(
          `SELECT COUNT(*) AS total_projects,
                  SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_projects${financeSelect}
             FROM projects WHERE organization_id = :organizationId`,
          { organizationId: request.auth!.organizationId },
        ),
        queryRows(
          `SELECT COUNT(*) AS total_tasks,
                  SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS completed_tasks
             FROM tasks WHERE organization_id = :organizationId`,
          { organizationId: request.auth!.organizationId },
        ),
        queryRows(
          `SELECT NVL(SUM(duration_minutes), 0) AS total_minutes,
                  NVL(SUM(CASE WHEN billable = 1 THEN duration_minutes ELSE 0 END), 0) AS billable_minutes
             FROM time_entries WHERE organization_id = :organizationId`,
          { organizationId: request.auth!.organizationId },
        ),
      ]);

      return {
        projects: projectStats[0] ?? {},
        tasks: taskStats[0] ?? {},
        time: timeStats[0] ?? {},
      };
    },
  );

  // 8b. Dashboard Analytics Aggregations (Role-scoped Oracle SQL GROUP BY queries)
  app.get(
    "/api/v1/dashboard/analytics",
    { preHandler: [requireAuth] },
    async (request) => {
      const { role, organizationId, userId } = request.auth!;
      const daysRaw = Number((request.query as { days?: string })?.days ?? 30);
      const days = Number.isFinite(daysRaw)
        ? Math.max(1, Math.min(365, Math.round(daysRaw)))
        : 30;
      const isClient = role === "client";
      const isLeader = isProjectLeaderRole(role);
      const showFinance = canViewFinanceRole(role);

      if (isClient) {
        const [projectStatus, deliverables] = await Promise.all([
          queryRows(
            `SELECT p.status, COUNT(*) AS total
             FROM projects p
             JOIN client_users cu ON cu.client_id = p.client_id AND cu.organization_id = p.organization_id
            WHERE p.organization_id = :organizationId AND cu.user_id = :userId AND p.client_visible = 1
            GROUP BY p.status`,
            { organizationId, userId },
          ),
          queryRows(
            `SELECT t.status, COUNT(*) AS total
             FROM tasks t
             JOIN projects p ON p.id = t.project_id AND p.organization_id = t.organization_id
             JOIN client_users cu ON cu.client_id = p.client_id AND cu.organization_id = p.organization_id
            WHERE t.organization_id = :organizationId AND cu.user_id = :userId AND t.client_visible = 1
            GROUP BY t.status`,
            { organizationId, userId },
          ),
        ]);
        return { role, days, projectStatus, deliverables, finance: null };
      }

      const [
        projectStatus,
        taskDaily,
        workload,
        attendanceDaily,
        financeSummary,
      ] = await Promise.all([
        queryRows(
          `SELECT status, COUNT(*) AS total
           FROM projects
          WHERE organization_id = :organizationId
          GROUP BY status`,
          { organizationId },
        ),
        queryRows(
          `SELECT TO_CHAR(TRUNC(updated_at), 'YYYY-MM-DD') AS day,
                COUNT(*) AS created_or_updated,
                SUM(CASE WHEN status = 'done' OR status = 'completed' THEN 1 ELSE 0 END) AS completed
           FROM tasks
          WHERE organization_id = :organizationId
            AND updated_at >= SYSTIMESTAMP - NUMTODSINTERVAL(:days, 'DAY')
            AND (:isLeader = 1 OR assignee_id = :userId)
          GROUP BY TRUNC(updated_at)
          ORDER BY TRUNC(updated_at) ASC`,
          { organizationId, days, isLeader: isLeader ? 1 : 0, userId },
        ),
        isLeader
          ? queryRows(
              `SELECT t.assignee_id AS user_id,
                    p.full_name,
                    COUNT(*) AS assigned_tasks,
                    SUM(CASE WHEN t.status IN ('done', 'completed') THEN 1 ELSE 0 END) AS completed_tasks,
                    SUM(CASE WHEN t.status NOT IN ('done', 'completed') AND t.due_date < TRUNC(SYSDATE) THEN 1 ELSE 0 END) AS overdue_tasks
               FROM tasks t
               LEFT JOIN profiles p ON p.id = t.assignee_id
              WHERE t.organization_id = :organizationId AND t.assignee_id IS NOT NULL
              GROUP BY t.assignee_id, p.full_name
              ORDER BY assigned_tasks DESC
              ${hasOrganizationWideOwnerAccess(request.auth!) ? "" : "FETCH FIRST 12 ROWS ONLY"}`,
              { organizationId },
            )
          : Promise.resolve([]),
        queryRows(
          `SELECT TO_CHAR(work_date, 'YYYY-MM-DD') AS day,
                COUNT(*) AS present_count,
                NVL(SUM(total_minutes), 0) AS total_minutes
           FROM attendance_records
          WHERE organization_id = :organizationId
            AND work_date >= TRUNC(SYSDATE) - :days
            AND (:isLeader = 1 OR user_id = :userId)
          GROUP BY work_date
          ORDER BY work_date ASC`,
          { organizationId, days, isLeader: isLeader ? 1 : 0, userId },
        ),
        showFinance
          ? queryRows(
              `SELECT NVL(SUM(budget), 0) AS total_budget,
                    NVL(SUM(spent), 0) AS total_spent
               FROM projects
              WHERE organization_id = :organizationId`,
              { organizationId },
            )
          : Promise.resolve([]),
      ]);

      const organizationSummary = hasOrganizationWideOwnerAccess(request.auth!)
        ? ((
            await queryRows(
              `SELECT (SELECT COUNT(*) FROM memberships WHERE organization_id=:organizationId) AS total_users,
              (SELECT COUNT(*) FROM projects WHERE organization_id=:organizationId) AS total_projects,
              (SELECT COUNT(*) FROM clients WHERE organization_id=:organizationId) AS total_clients,
              (SELECT COUNT(*) FROM tasks WHERE organization_id=:organizationId) AS total_tasks,
              (SELECT NVL(SUM(duration_minutes),0) FROM time_entries WHERE organization_id=:organizationId) AS total_work_minutes
       FROM dual`,
              { organizationId },
            )
          )[0] ?? null)
        : null;

      return {
        role,
        ...(hasOrganizationWideOwnerAccess(request.auth!)
          ? { organizationSummary }
          : {}),
        days,
        projectStatus,
        taskDaily,
        workload,
        attendanceDaily,
        finance: showFinance ? (financeSummary[0] ?? null) : null,
      };
    },
  );

  // 9. Notifications
  app.get(
    "/api/v1/notifications",
    { preHandler: [requireAuth] },
    async (request) => {
      const rows = await queryRows(
        `SELECT id, title, body, link_url, is_read, created_at
         FROM notifications
        WHERE organization_id = :organizationId AND user_id = :userId
        ORDER BY created_at DESC
        FETCH FIRST 50 ROWS ONLY`,
        {
          organizationId: request.auth!.organizationId,
          userId: request.auth!.userId,
        },
      );
      return { data: rows };
    },
  );

  // 10. Private Files (Backend-mediated OCI Object Storage — strict tenant, client & project isolation)
  app.get("/api/v1/files", { preHandler: [requireAuth] }, async (request) => {
    const { role, organizationId, userId } = request.auth!;
    const isClient = role === "client";
    const isLeader = isProjectLeaderRole(role);

    if (isClient) {
      const rows = await queryRows(
        `SELECT pf.id, pf.project_id, pf.task_id, pf.file_name, pf.mime_type, pf.file_size_bytes, pf.created_at
           FROM project_files pf
           JOIN projects p ON p.id = pf.project_id AND p.organization_id = pf.organization_id
           JOIN client_users cu ON cu.client_id = p.client_id AND cu.organization_id = p.organization_id
          WHERE pf.organization_id = :organizationId
            AND pf.client_visible = 1
            AND cu.user_id = :userId
          ORDER BY pf.created_at DESC
          ${hasOrganizationWideOwnerAccess(request.auth!) ? "" : "FETCH FIRST 100 ROWS ONLY"}`,
        { organizationId, userId },
      );
      return { data: rows };
    }

    const visibilityFilter = isLeader
      ? ""
      : ` AND (
            pf.uploaded_by = :userId
            OR EXISTS (
              SELECT 1 FROM project_members pm
               WHERE pm.project_id = pf.project_id
                 AND pm.organization_id = pf.organization_id
                 AND pm.user_id = :userId
            )
          )`;
    const rows = await queryRows(
      `SELECT pf.id, pf.project_id, pf.task_id, pf.file_name, pf.mime_type, pf.file_size_bytes, pf.created_at
         FROM project_files pf
        WHERE pf.organization_id = :organizationId${visibilityFilter}
        ORDER BY pf.created_at DESC
        ${hasOrganizationWideOwnerAccess(request.auth!) ? "" : "FETCH FIRST 100 ROWS ONLY"}`,
      isLeader ? { organizationId } : { organizationId, userId },
    );
    return { data: rows };
  });

  app.post(
    "/api/v1/files/upload",
    { preHandler: [requireAuth, enforceCsrf, requireRole("member")] },
    async (request, reply) => {
      const file = await request.file();
      if (!file) {
        throw new ValidationError("Missing multipart file upload");
      }
      const buffer = await file.toBuffer();
      validateUploadMetadata(
        file.mimetype,
        buffer.byteLength,
        env.MAX_UPLOAD_BYTES,
      );

      const fileId = generateId();
      const objectKey = buildTenantObjectKey(
        request.auth!.organizationId,
        "projects",
        fileId,
        file.filename,
      );
      const { sha256 } = await storage.putObject(
        objectKey,
        buffer,
        file.mimetype,
      );

      await executeStatement(
        `INSERT INTO project_files (
           id, organization_id, uploaded_by, file_name, mime_type, file_size_bytes,
           storage_bucket, storage_object_key, sha256_checksum
         ) VALUES (
           :id, :organizationId, :uploadedBy, :fileName, :mimeType, :fileSize,
           :bucket, :objectKey, :sha256
         )`,
        {
          id: fileId,
          organizationId: request.auth!.organizationId,
          uploadedBy: request.auth!.userId,
          fileName: file.filename.slice(0, 255),
          mimeType: file.mimetype,
          fileSize: buffer.byteLength,
          bucket: env.OCI_BUCKET_NAME,
          objectKey,
          sha256,
        },
      );

      return reply
        .status(201)
        .send({ id: fileId, fileName: file.filename, sha256 });
    },
  );

  // 11. Settings
  app.get(
    "/api/v1/settings",
    { preHandler: [requireAuth, requireRole("admin")] },
    async (request) => {
      const rows = await queryRows(
        `SELECT id, name, slug, currency, timezone, settings
           FROM organizations
          WHERE id = :organizationId`,
        { organizationId: request.auth!.organizationId },
      );
      if (!rows[0]) {
        throw new NotFoundError("Organization settings not found");
      }
      return { data: rows[0] };
    },
  );
}
