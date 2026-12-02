import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceContext } from "../../src/types";

const state = vi.hoisted(() => ({
  calls: [] as { table: string; filters: [string, unknown][] }[],
}));

vi.mock("@/services/supabase/admin", () => ({
  createAdminClient: () => null,
}));

vi.mock("@/services/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      const filters: [string, unknown][] = [];
      state.calls.push({ table, filters });
      const q = {
        select: () => q,
        eq: (column: string, value: unknown) => {
          filters.push([column, value]);
          return q;
        },
        in: () => q,
        order: () => q,
        limit: () => q,
        then: (resolve: (r: unknown) => unknown) => {
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return q;
    },
  }),
}));

import { getMyWorkTasks } from "../../src/modules/my-work/services/my-work.service";

const ownerCtx = {
  role: "owner",
  roles: ["owner"],
  user: { id: "owner-b" },
  organizationId: "org-a",
} as WorkspaceContext;

beforeEach(() => {
  state.calls = [];
});

describe("Personal My Work isolation across all roles", () => {
  it("scopes Owner My Work strictly to tasks assigned to the authenticated Owner", async () => {
    expect(await getMyWorkTasks(ownerCtx)).toEqual([]);
    expect(
      state.calls.find((c) => c.table === "tasks")?.filters,
    ).toContainEqual(["assignee_id", "owner-b"]);
    expect(
      state.calls.find((c) => c.table === "task_assignments")?.filters,
    ).toContainEqual(["assigned_user_id", "owner-b"]);
  });

  it("scopes Admin My Work strictly to the authenticated Admin", async () => {
    await getMyWorkTasks({
      ...ownerCtx,
      role: "admin",
      roles: ["admin"],
      user: { id: "admin-c", fullName: "Admin C" },
    });
    expect(
      state.calls.find((c) => c.table === "tasks")?.filters,
    ).toContainEqual(["assignee_id", "admin-c"]);
    expect(
      state.calls.find((c) => c.table === "task_assignments")?.filters,
    ).toContainEqual(["assigned_user_id", "admin-c"]);
  });

  it("scopes Member My Work strictly to the authenticated Member", async () => {
    await getMyWorkTasks({
      ...ownerCtx,
      role: "member",
      roles: ["member"],
      user: { id: "member-e", fullName: "Member E" },
    });
    expect(
      state.calls.find((c) => c.table === "tasks")?.filters,
    ).toContainEqual(["assignee_id", "member-e"]);
    expect(
      state.calls.find((c) => c.table === "task_assignments")?.filters,
    ).toContainEqual(["assigned_user_id", "member-e"]);
  });
});
