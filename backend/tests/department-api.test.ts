import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ query: vi.fn(), execute: vi.fn() }));
vi.mock("../src/config/oracle.js", () => ({
  queryRows: db.query,
  executeStatement: vi.fn(),
  withConnection: async (fn: (c: unknown) => unknown) =>
    fn({ execute: db.execute }),
  withTransaction: async (fn: (c: unknown) => unknown) =>
    fn({ execute: db.execute }),
}));
import { buildApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { sha256Hex } from "../src/utils/crypto.js";
const departmentId = "30000000-0000-4000-8000-000000000001";
const cookie = { truvo_session: "session" };
const headers = { "x-csrf-token": "csrf" };
const session = {
  SESSION_ID: "s",
  USER_ID: "owner",
  EMAIL: "owner@example.test",
  FULL_NAME: "Owner",
  ORGANIZATION_ID: "org",
  ROLE: "owner",
  CSRF_TOKEN_HASH: sha256Hex("csrf"),
};

describe("Department API authentication, CSRF and validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.query.mockResolvedValue([session]);
    db.execute.mockResolvedValue({ rows: [], rowsAffected: 1 });
  });
  it("rejects unauthenticated access on every department endpoint", async () => {
    const app = await buildApp(
      loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
    );
    for (const [method, url, payload] of [
      ["GET", "/api/v1/departments", undefined],
      ["GET", `/api/v1/departments/${departmentId}`, undefined],
      ["POST", "/api/v1/departments", { name: "Development" }],
      [
        "PATCH",
        `/api/v1/departments/${departmentId}`,
        { action: "add_members", memberIds: [departmentId] },
      ],
      ["DELETE", `/api/v1/departments?id=${departmentId}`, undefined],
    ] as const) {
      expect((await app.inject({ method, url, payload })).statusCode).toBe(401);
    }
    expect(db.execute).not.toHaveBeenCalled();
    await app.close();
  });
  it("rejects missing and incorrect CSRF tokens", async () => {
    const app = await buildApp(
      loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
    );
    for (const header of [{}, { "x-csrf-token": "incorrect" }])
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/v1/departments",
            cookies: cookie,
            headers: header,
            payload: { name: "Development" },
          })
        ).statusCode,
      ).toBe(403);
    expect(db.execute).not.toHaveBeenCalled();
    await app.close();
  });
  it("creates only after valid authentication, CSRF and payload", async () => {
    const app = await buildApp(
      loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
    );
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/departments",
      cookies: cookie,
      headers,
      payload: { name: "Development", memberIds: [] },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ success: true });
    expect(
      db.execute.mock.calls.find(([sql]) =>
        sql.startsWith("INSERT INTO departments"),
      )?.[1],
    ).toMatchObject({ org: "org", actor: "owner" });
    await app.close();
  });
  it("rejects invalid IDs, empty names and forged fields", async () => {
    const app = await buildApp(
      loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
    );
    for (const payload of [
      { name: "" },
      { name: "Development", memberIds: ["invalid"] },
      { name: "Development", organizationId: "other-org", role: "owner" },
    ])
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/v1/departments",
            cookies: cookie,
            headers,
            payload,
          })
        ).statusCode,
      ).toBe(400);
    expect(
      (
        await app.inject({
          method: "PATCH",
          url: "/api/v1/departments/invalid",
          cookies: cookie,
          headers,
          payload: { action: "add_members", memberIds: [departmentId] },
        })
      ).statusCode,
    ).toBe(400);
    expect(db.execute).not.toHaveBeenCalled();
    await app.close();
  });
  it("denies client listing and ordinary member creation through direct API access", async () => {
    const app = await buildApp(
      loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
    );
    db.query.mockResolvedValue([{ ...session, ROLE: "client" }]);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/departments",
          cookies: cookie,
        })
      ).statusCode,
    ).toBe(403);
    db.query.mockResolvedValue([{ ...session, ROLE: "member" }]);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/departments",
          cookies: cookie,
          headers,
          payload: { name: "Forbidden" },
        })
      ).statusCode,
    ).toBe(403);
    expect(db.execute).not.toHaveBeenCalled();
    await app.close();
  });
});
