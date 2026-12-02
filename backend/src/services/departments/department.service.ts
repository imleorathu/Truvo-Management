import oracledb from "oracledb";
import { withConnection, withTransaction } from "../../config/oracle.js";
import type { AuthContext } from "../../middleware/auth.middleware.js";
import { generateId } from "../../utils/crypto.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../utils/errors.js";
import {
  canManageDepartment,
  canViewAllDepartments,
  isDepartmentAdmin,
} from "./department-policy.js";

type Row = Record<string, unknown>;
async function rows(
  c: oracledb.Connection,
  sql: string,
  binds: Record<string, unknown>,
) {
  return (await c.execute<Row>(sql, binds)).rows ?? [];
}
function internal(actor: AuthContext) {
  if (
    ![
      "owner",
      "admin",
      "project_manager",
      "manager",
      "department_manager",
      "member",
      "team_member",
    ].includes(actor.role)
  )
    throw new ForbiddenError("Clients cannot access departments.");
}

export async function listDepartments(actor: AuthContext, id?: string) {
  internal(actor);
  return withConnection(async (c) => {
    const depts = await rows(
      c,
      `SELECT d.id,d.name,d.description,d.lead_user_id,d.status,d.created_at
      FROM departments d WHERE d.organization_id=:org AND d.archived_at IS NULL AND (:id IS NULL OR d.id=:id)
      AND (:allDepartments=1 OR d.lead_user_id=:actor OR EXISTS
        (SELECT 1 FROM memberships m WHERE m.organization_id=d.organization_id AND m.user_id=:actor AND m.department_id=d.id AND m.status='active'))
      ORDER BY d.name`,
      {
        org: actor.organizationId,
        id: id ?? null,
        allDepartments: canViewAllDepartments(actor) ? 1 : 0,
        actor: actor.userId,
      },
    );
    if (id && !depts.length) throw new NotFoundError("Department not found.");
    const selectable =
      isDepartmentAdmin(actor) ||
      depts.some((d) =>
        canManageDepartment(actor, d.LEAD_USER_ID as string | null),
      );
    const people = await rows(
      c,
      `SELECT p.id,p.full_name,p.email,p.avatar_url,p.job_title,m.role,m.department_id,m.department_joined_at,m.status,d.name AS department_name
      FROM memberships m JOIN profiles p ON p.id=m.user_id
      LEFT JOIN departments d ON d.id=m.department_id AND d.organization_id=m.organization_id
      WHERE m.organization_id=:org AND m.role<>'client' AND p.deleted_at IS NULL ORDER BY p.full_name`,
      { org: actor.organizationId },
    );
    const visible = new Set(depts.map((d) => d.ID));
    const members = people
      .filter((m) => selectable || visible.has(m.DEPARTMENT_ID))
      .map((m) => ({
        id: String(m.ID),
        name: String(m.FULL_NAME ?? "Team Member"),
        email: String(m.EMAIL),
        avatar_url: m.AVATAR_URL,
        role: m.ROLE,
        designation: m.JOB_TITLE,
        department_id: m.DEPARTMENT_ID,
        department_name: m.DEPARTMENT_NAME,
        joined_at: m.DEPARTMENT_JOINED_AT,
        active: m.STATUS === "active",
      }));
    const departments = depts.map((d) => {
      const assigned = members.filter((m) => m.department_id === d.ID);
      return {
        id: d.ID,
        name: d.NAME,
        description: d.DESCRIPTION,
        lead_id: d.LEAD_USER_ID,
        lead_name: members.find((m) => m.id === d.LEAD_USER_ID)?.name ?? null,
        status: d.STATUS,
        created_at: d.CREATED_AT,
        member_count: assigned.length,
        active_member_count: assigned.filter((m) => m.active).length,
        members: assigned,
        can_manage: canManageDepartment(actor, d.LEAD_USER_ID as string | null),
        can_delete: isDepartmentAdmin(actor),
      };
    });
    return {
      departments,
      members: selectable ? members.filter((m) => m.active) : [],
      canCreate: isDepartmentAdmin(actor),
      ...(id ? { department: departments[0] } : {}),
    };
  });
}

export async function changeDepartment(
  actor: AuthContext,
  action: string,
  id: string | null,
  payload: {
    name?: string;
    description?: string;
    leadId?: string | null;
    status?: string;
    memberIds?: string[];
    userId?: string;
  },
) {
  internal(actor);
  try {
    return await withTransaction(async (c) => {
      const org = actor.organizationId;
      let dept: Row | undefined;
      if (action === "create") {
        if (!isDepartmentAdmin(actor))
          throw new ForbiddenError(
            "Only administrators can create departments.",
          );
      } else {
        dept = (
          await rows(
            c,
            "SELECT id,lead_user_id,name FROM departments WHERE id=:id AND organization_id=:org AND archived_at IS NULL FOR UPDATE",
            { id, org },
          )
        )[0];
        if (!dept) throw new NotFoundError("Department not found.");
        if (!canManageDepartment(actor, dept.LEAD_USER_ID as string | null))
          throw new ForbiddenError("You cannot manage this department.");
        if (action === "delete" && !isDepartmentAdmin(actor))
          throw new ForbiddenError(
            "Only administrators can delete departments.",
          );
        if (
          action === "update" &&
          !isDepartmentAdmin(actor) &&
          (payload.leadId ?? null) !== dept.LEAD_USER_ID
        )
          throw new ForbiddenError("Only administrators can assign managers.");
      }
      const targetId = id ?? generateId();
      const selected = [
        ...new Set([
          ...(payload.memberIds ?? []),
          ...((action === "create" || action === "update") && payload.leadId
            ? [payload.leadId]
            : []),
        ]),
      ].sort();
      // Include removals in the same stable lock order as additions.
      const selectedBinds = Object.fromEntries(
        selected.map((userId, index) => [`member${index}`, userId]),
      );
      const selectedClause = selected.length
        ? ` OR user_id IN (${selected.map((_, index) => `:member${index}`).join(",")})`
        : "";
      await rows(
        c,
        `SELECT user_id FROM memberships WHERE organization_id=:org AND (department_id=:id${selectedClause}) ORDER BY user_id FOR UPDATE`,
        { org, id, ...selectedBinds },
      );
      for (const userId of selected) {
        const member = (
          await rows(
            c,
            `SELECT m.department_id,m.role,m.status FROM memberships m JOIN profiles p ON p.id=m.user_id
          WHERE m.organization_id=:org AND m.user_id=:userId AND p.deleted_at IS NULL FOR UPDATE OF m.department_id`,
            { org, userId },
          )
        )[0];
        if (!member || member.ROLE === "client" || member.STATUS !== "active")
          throw new ValidationError(
            "Selected user is not an active internal workspace member.",
          );
        if (member.DEPARTMENT_ID && member.DEPARTMENT_ID !== id)
          throw new ConflictError(
            "Selected user already belongs to another department. Remove that assignment first.",
          );
      }
      if (action === "create") {
        await c.execute(
          `INSERT INTO departments(id,organization_id,name,slug,description,lead_user_id,status,created_by)
          VALUES(:id,:org,:name,:slug,:description,:lead,:status,:actor)`,
          {
            id: targetId,
            org,
            name: payload.name,
            slug: targetId,
            description: payload.description || null,
            lead: payload.leadId ?? null,
            status: payload.status ?? "active",
            actor: actor.userId,
          },
        );
      } else if (action === "update") {
        await c.execute(
          "UPDATE departments SET name=:name,description=:description,lead_user_id=:lead,status=:status,updated_at=SYSTIMESTAMP WHERE id=:id AND organization_id=:org",
          {
            name: payload.name,
            description: payload.description || null,
            lead: payload.leadId ?? null,
            status: payload.status,
            id,
            org,
          },
        );
        if (payload.memberIds !== undefined) {
          const current = await rows(
            c,
            "SELECT user_id FROM memberships WHERE organization_id=:org AND department_id=:id ORDER BY user_id FOR UPDATE",
            { org, id },
          );
          for (const member of current) {
            const userId = String(member.USER_ID);
            if (!selected.includes(userId)) {
              await c.execute(
                "UPDATE memberships SET department_id=NULL,department_joined_at=NULL,department_added_by=NULL,updated_at=SYSTIMESTAMP WHERE organization_id=:org AND department_id=:id AND user_id=:userId",
                { org, id, userId },
              );
            }
          }
        }
      } else if (action === "remove_member") {
        if (dept?.LEAD_USER_ID === payload.userId)
          throw new ConflictError(
            "Reassign or clear the department manager before removing this member.",
          );
        await c.execute(
          "UPDATE memberships SET department_id=NULL,department_joined_at=NULL,department_added_by=NULL,updated_at=SYSTIMESTAMP WHERE organization_id=:org AND department_id=:id AND user_id=:userId",
          { org, id, userId: payload.userId },
        );
      } else if (action === "delete") {
        const archiveMembers = await rows(
          c,
          "SELECT user_id,department_joined_at,department_added_by FROM memberships WHERE organization_id=:org AND department_id=:id ORDER BY user_id",
          { org, id },
        );
        await c.execute(
          "UPDATE memberships SET department_id=NULL,department_joined_at=NULL,department_added_by=NULL WHERE organization_id=:org AND department_id=:id",
          { org, id },
        );
        await c.execute(
          "UPDATE departments SET archived_at=SYSTIMESTAMP,archived_by=:actor,archived_members=:archiveMembers,status='inactive',updated_at=SYSTIMESTAMP WHERE id=:id AND organization_id=:org",
          {
            org,
            id,
            actor: actor.userId,
            archiveMembers: {
              val: JSON.stringify(archiveMembers),
              type: oracledb.CLOB,
            },
          },
        );
      } else if (action !== "add_members")
        throw new ValidationError("Unknown department operation.");
      for (const userId of selected) {
        await c.execute(
          `UPDATE memberships SET department_id=:id,department_joined_at=SYSTIMESTAMP,department_added_by=:actor,updated_at=SYSTIMESTAMP
          WHERE organization_id=:org AND user_id=:userId AND (department_id IS NULL OR department_id<>:id)`,
          { id: targetId, actor: actor.userId, org, userId },
        );
      }
      await c.execute(
        `INSERT INTO activity_logs(id,organization_id,actor_id,action,entity_type,entity_id,metadata)
        VALUES(:logId,:org,:actor,:action,'departments',:id,:metadata)`,
        {
          logId: generateId(),
          org,
          actor: actor.userId,
          action: `department.${action}`,
          id: targetId,
          metadata: JSON.stringify({
            departmentName: payload.name ?? dept?.NAME,
            previousManagerId: dept?.LEAD_USER_ID,
            memberIds: selected,
            removedUserId: payload.userId,
          }),
        },
      );
      return targetId;
    });
  } catch (error) {
    if ((error as { errorNum?: number }).errorNum === 1)
      throw new ConflictError("A department with this name already exists.");
    throw error;
  }
}
