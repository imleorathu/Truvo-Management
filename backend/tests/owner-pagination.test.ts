import { describe, expect, it } from "vitest";
import { readOrganizationRows } from "../../src/services/supabase/organization-read";
import { hasOrganizationWideOwnerAccess } from "../../src/lib/rbac/organization-visibility";

function queryFixture(total: number, serverCap = 500, failAt = -1) {
  let offset = 0;
  let end = 0;
  const calls: number[] = [];
  const order: string[] = [];
  const rows = Array.from({ length: total }, (_, id) => ({
    id,
    organization_id: "org-a",
  }));
  const query = {
    order: (key: string) => {
      order.push(key);
      return query;
    },
    range: (from: number, to: number) => {
      offset = from;
      end = to;
      calls.push(from);
      return query;
    },
    then: <T>(
      resolve: (r: {
        data: typeof rows | null;
        error: { message: string } | null;
      }) => T,
    ) =>
      Promise.resolve(
        offset === failAt
          ? { data: null, error: { message: "Database unavailable" } }
          : {
              data: calls.length
                ? rows.slice(offset, Math.min(end + 1, offset + serverCap))
                : rows.slice(0, 200),
              error: null,
            },
      ).then(resolve),
  };
  return { query, calls, order };
}
describe("Owner organization reads", () => {
  it("retrieves every row past existing UI and server caps", async () => {
    const fixture = queryFixture(1234, 100);
    const result = await readOrganizationRows({ role: "owner" }, fixture.query);
    expect(result.data).toHaveLength(1234);
    expect(new Set(result.data!.map((r) => r.id)).size).toBe(1234);
    expect(fixture.calls).toContain(1200);
    expect(fixture.order).toEqual(["id"]);
    expect(result.data!.every((r) => r.organization_id === "org-a")).toBe(true);
  });
  it("does not silently return partial metrics after a failed page", async () => {
    const fixture = queryFixture(700, 500, 500);
    await expect(
      readOrganizationRows({ role: "owner" }, fixture.query),
    ).rejects.toThrow("Database unavailable");
  });
  it.each([
    "admin",
    "project_manager",
    "department_manager",
    "account_manager",
    "finance_manager",
    "member",
    "team_member",
    "freelancer",
    "client",
  ])("keeps %s reads and limits unchanged", async (role) => {
    const fixture = queryFixture(1234);
    const result = await readOrganizationRows({ role }, fixture.query);
    expect(result.data).toHaveLength(200);
    expect(fixture.calls).toEqual([]);
    expect(fixture.order).toEqual([]);
    expect(hasOrganizationWideOwnerAccess({ role })).toBe(false);
  });
  it("recognizes Owner only from the server-resolved organization roles", () => {
    expect(
      hasOrganizationWideOwnerAccess({ role: "member", roles: ["owner"] }),
    ).toBe(true);
    expect(
      hasOrganizationWideOwnerAccess({ role: "member", roles: ["admin"] }),
    ).toBe(false);
  });
});
