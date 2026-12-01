import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";
import { buildOraclePoolAttributes } from "../src/config/oracle.js";
import { hasMinimumRole } from "../src/middleware/auth.middleware.js";
import {
  buildTenantObjectKey,
  sanitizeFileName,
  validateUploadMetadata,
} from "../src/services/storage/oci-object-storage.service.js";
import { buildApp } from "../src/app.js";
import { hashPassword, sha256Hex, verifyPassword } from "../src/utils/crypto.js";

describe("TRUVO Backend Security & API Unit Tests", () => {
  it("hashes and verifies passwords using scrypt", async () => {
    const hash = await hashPassword("TruvoSecurePass!2026");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("TruvoSecurePass!2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("enforces role hierarchy strictly", () => {
    expect(hasMinimumRole("owner", "admin")).toBe(true);
    expect(hasMinimumRole("admin", "manager")).toBe(true);
    expect(hasMinimumRole("member", "admin")).toBe(false);
    expect(hasMinimumRole("client", "member")).toBe(false);
  });

  it("builds conservative Oracle Thin-mode pool attributes", () => {
    const env = loadEnv({
      NODE_ENV: "test",
      ORACLE_USER: "TRUVO_APP",
      ORACLE_PASSWORD: "test-password",
      ORACLE_CONNECT_STRING: "truvoprd_tp",
      ORACLE_WALLET_DIR: "/run/secrets/oracle-wallet",
      ORACLE_POOL_MIN: "1",
      ORACLE_POOL_MAX: "5",
    });
    const attrs = buildOraclePoolAttributes(env);
    expect(attrs.poolMin).toBe(1);
    expect(attrs.poolMax).toBe(5);
    expect(attrs.configDir).toBe("/run/secrets/oracle-wallet");
    expect(attrs.walletLocation).toBe("/run/secrets/oracle-wallet");
  });

  it("rejects wildcard CORS origins in production", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        SESSION_SECRET: "a".repeat(64),
        ALLOWED_ORIGINS: "*",
      })
    ).toThrow(/wildcard/i);
  });

  it("sanitizes tenant object storage keys and blocks invalid MIME types", () => {
    const key = buildTenantObjectKey(
      "12345678-1234-4123-8123-1234567890ab",
      "projects",
      "file-001",
      "../../secret report (final).pdf"
    );
    expect(key).toBe(
      "organizations/12345678-1234-4123-8123-1234567890ab/projects/file-001-secret_report__final_.pdf"
    );
    expect(sanitizeFileName("../evil.exe")).toBe("evil.exe");
    expect(() => validateUploadMetadata("application/x-msdownload", 1024, 1024 * 1024)).toThrow(
      /not permitted/i
    );
  });

  it("serves /api/v1/health/live (200), /api/v1/health/version (200), and /api/v1/health/ready (503 without Oracle)", async () => {
    const env = loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" });
    const app = await buildApp(env);

    const live = await app.inject({ method: "GET", url: "/api/v1/health/live" });
    expect(live.statusCode).toBe(200);
    expect(live.json().status).toBe("ok");

    const version = await app.inject({ method: "GET", url: "/api/v1/health/version" });
    expect(version.statusCode).toBe(200);
    expect(version.json().service).toBe("truvo-backend");

    const ready = await app.inject({ method: "GET", url: "/api/v1/health/ready" });
    expect(ready.statusCode).toBe(503);
    expect(ready.json().status).toBe("degraded");

    const unauth = await app.inject({ method: "GET", url: "/api/v1/projects" });
    expect(unauth.statusCode).toBe(401);

    await app.close();
  });

  it("produces deterministic SHA-256 hashes for session tokens", () => {
    const digest = sha256Hex("sample-opaque-token");
    expect(digest).toHaveLength(64);
  });
});
