import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "../src/middleware/auth.middleware.js";
const execute = vi.fn();
const commit = vi.fn();
const rollback = vi.fn();
vi.mock("../src/config/oracle.js", () => ({
  withConnection: async (fn: (c: unknown) => unknown) => fn({ execute }),
  withTransaction: async (fn: (c: unknown) => unknown) => {
    try {
      const result = await fn({ execute });
      commit();
      return result;
    } catch (error) {
      rollback();
      throw error;
    }
  },
}));
import {
  changeDepartment,
  listDepartments,
} from "../src/services/departments/department.service.js";
import { canManageDepartment } from "../src/services/departments/department-policy.js";
const actor: AuthContext = {
  sessionId: "s",
  userId: "owner",
  email: "owner@example.test",
  fullName: "Owner",
  organizationId: "org",
  role: "owner",
  csrfTokenHash: "hash",
};

describe("Oracle department transactions and isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ rows: [], rowsAffected: 1 });
  });
  it("commits creation and member assignment on the same connection", async () => {
    execute.mockImplementation(async (sql: string) =>
      sql.startsWith("SELECT m.department_id")
        ? { rows: [{ DEPARTMENT_ID: null, ROLE: "member", STATUS: "active" }] }
        : { rowsAffected: 1 },
    );
    const id = await changeDepartment(actor, "create", null, {
      name: "Development",
      memberIds: ["person", "person"],
      leadId: "person",
      status: "active",
    });
    expect(id).toBeTruthy();
    expect(commit).toHaveBeenCalledOnce();
    expect(rollback).not.toHaveBeenCalled();
    const updates = execute.mock.calls.filter(([sql]) =>
      sql.includes("UPDATE memberships"),
    );
    expect(updates).toHaveLength(1);
    expect(updates[0][1]).toMatchObject({
      id,
      userId: "person",
      actor: "owner",
      org: "org",
    });
  });
  it("rolls back if membership assignment fails after inserting a department", async () => {
    execute.mockImplementation(async (sql: string) => {
      if (sql.includes("UPDATE memberships"))
        throw new Error("Oracle connection interrupted");
      return sql.startsWith("SELECT m.department_id")
        ? { rows: [{ DEPARTMENT_ID: null, ROLE: "member", STATUS: "active" }] }
        : { rowsAffected: 1 };
    });
    await expect(
      changeDepartment(actor, "create", null, {
        name: "Development",
        memberIds: ["person"],
      }),
    ).rejects.toThrow("interrupted");
    expect(commit).not.toHaveBeenCalled();
    expect(rollback).toHaveBeenCalledOnce();
  });
  it("rejects invalid, client, suspended and cross-tenant users before creating", async () => {
    for (const rows of [
      [],
      [{ ROLE: "client", STATUS: "active" }],
      [{ ROLE: "member", STATUS: "suspended" }],
    ]) {
      vi.clearAllMocks();
      execute.mockResolvedValue({ rows });
      await expect(
        changeDepartment(actor, "create", null, {
          name: "Invalid",
          memberIds: ["person"],
        }),
      ).rejects.toThrow("active internal");
      expect(
        execute.mock.calls.some(([sql]) =>
          sql.startsWith("INSERT INTO departments"),
        ),
      ).toBe(false);
    }
  });
  it("does not silently transfer an existing assignment", async () => {
    execute.mockResolvedValue({
      rows: [{ DEPARTMENT_ID: "other", ROLE: "member", STATUS: "active" }],
    });
    await expect(
      changeDepartment(actor, "create", null, {
        name: "Conflict",
        memberIds: ["person"],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });
  it("maps concurrent duplicate names to 409", async () => {
    execute.mockRejectedValue({ errorNum: 1 });
    await expect(
      changeDepartment(actor, "create", null, { name: "Duplicate" }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });
  it("denies unrelated managers, including departments without a manager", async () => {
    const manager = {
      ...actor,
      userId: "manager",
      role: "department_manager" as const,
    };
    expect(canManageDepartment(manager, null)).toBe(false);
    execute.mockResolvedValue({
      rows: [{ ID: "department", LEAD_USER_ID: null }],
    });
    await expect(
      changeDepartment(manager, "add_members", "department", {
        memberIds: ["person"],
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      changeDepartment(manager, "create", null, { name: "Forbidden" }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
  it("protects a manager from removal and never deletes accounts on ordinary removal", async () => {
    execute.mockImplementation(async (sql: string) =>
      sql.startsWith("SELECT id,lead_user_id")
        ? { rows: [{ ID: "dept", LEAD_USER_ID: "manager" }] }
        : { rowsAffected: 1 },
    );
    await expect(
      changeDepartment(actor, "remove_member", "dept", { userId: "manager" }),
    ).rejects.toMatchObject({ statusCode: 409 });
    execute.mockClear();
    await changeDepartment(actor, "remove_member", "dept", {
      userId: "person",
    });
    expect(
      execute.mock.calls.some(([sql]) =>
        /DELETE FROM (profiles|auth_users|memberships|tasks|projects)/.test(
          sql,
        ),
      ),
    ).toBe(false);
    expect(
      execute.mock.calls.find(([sql]) =>
        sql.includes("UPDATE memberships"),
      )?.[1],
    ).toMatchObject({ org: "org", id: "dept", userId: "person" });
  });
  it("denies clients and finance/account roles access to departments", async () => {
    for (const role of [
      "client",
      "finance_manager",
      "account_manager",
      "freelancer",
    ] as const)
      await expect(listDepartments({ ...actor, role })).rejects.toMatchObject({
        statusCode: 403,
      });
    expect(execute).not.toHaveBeenCalled();
  });
  it("archives without deleting any department, user, project or history row", async () => {
    execute.mockImplementation(async (sql: string) => {
      if (sql.startsWith("SELECT id,lead_user_id"))
        return {
          rows: [{ ID: "dept", LEAD_USER_ID: "manager", NAME: "Development" }],
        };
      if (sql.startsWith("SELECT user_id"))
        return { rows: [{ USER_ID: "person" }] };
      return { rowsAffected: 1 };
    });
    await changeDepartment(actor, "delete", "dept", {});
    expect(execute.mock.calls.some(([sql]) => /DELETE FROM/i.test(sql))).toBe(
      false,
    );
    expect(
      execute.mock.calls.find(([sql]) =>
        sql.includes("archived_at=SYSTIMESTAMP"),
      )?.[1],
    ).toMatchObject({ id: "dept", org: "org", actor: "owner" });
    expect(commit).toHaveBeenCalledOnce();
  });
  it("replaces members atomically while keeping unchanged memberships", async () => {
    execute.mockImplementation(async (sql: string) => {
      if (sql.startsWith("SELECT id,lead_user_id"))
        return { rows: [{ ID: "dept", LEAD_USER_ID: null }] };
      if (sql.startsWith("SELECT m.department_id"))
        return {
          rows: [{ DEPARTMENT_ID: "dept", ROLE: "member", STATUS: "active" }],
        };
      if (sql.startsWith("SELECT user_id"))
        return { rows: [{ USER_ID: "keep" }, { USER_ID: "remove" }] };
      return { rowsAffected: 1 };
    });
    await changeDepartment(actor, "update", "dept", {
      name: "Updated",
      description: "Changed",
      leadId: "keep",
      status: "active",
      memberIds: ["keep"],
    });
    const clears = execute.mock.calls.filter(([sql]) =>
      sql.includes("UPDATE memberships SET department_id=NULL"),
    );
    expect(clears).toHaveLength(1);
    expect(clears[0][1]).toMatchObject({
      userId: "remove",
      org: "org",
      id: "dept",
    });
    expect(commit).toHaveBeenCalledOnce();
  });
  it("keeps legacy metadata-only updates from clearing members", async () => {
    execute.mockImplementation(async (sql: string) =>
      sql.startsWith("SELECT id,lead_user_id")
        ? { rows: [{ ID: "dept", LEAD_USER_ID: null }] }
        : { rows: [], rowsAffected: 1 },
    );
    await changeDepartment(actor, "update", "dept", {
      name: "Updated",
      status: "active",
    });
    expect(
      execute.mock.calls.some(([sql]) =>
        sql.includes("SET department_id=NULL"),
      ),
    ).toBe(false);
  });
  it("denies deletion for all non-administrative roles", async () => {
    execute.mockResolvedValue({
      rows: [{ ID: "dept", LEAD_USER_ID: actor.userId }],
    });
    for (const role of [
      "department_manager",
      "project_manager",
      "account_manager",
      "finance_manager",
      "team_member",
      "freelancer",
      "client",
    ] as const) {
      await expect(
        changeDepartment({ ...actor, role }, "delete", "dept", {}),
      ).rejects.toMatchObject({ statusCode: 403 });
    }
    expect(
      execute.mock.calls.some(([sql]) => sql.includes("UPDATE departments")),
    ).toBe(false);
  });
  it("rolls back an edit if auditing fails after member removals", async () => {
    execute.mockImplementation(async (sql: string) => {
      if (sql.startsWith("SELECT id,lead_user_id"))
        return { rows: [{ ID: "dept", LEAD_USER_ID: null }] };
      if (sql.startsWith("SELECT user_id"))
        return { rows: [{ USER_ID: "remove" }] };
      if (sql.startsWith("INSERT INTO activity_logs"))
        throw new Error("Audit failed");
      return { rowsAffected: 1 };
    });
    await expect(
      changeDepartment(actor, "update", "dept", {
        name: "Changed",
        leadId: null,
        memberIds: [],
        status: "active",
      }),
    ).rejects.toThrow("Audit failed");
    expect(commit).not.toHaveBeenCalled();
    expect(rollback).toHaveBeenCalledOnce();
  });
});
