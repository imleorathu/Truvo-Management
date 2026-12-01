import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "../src/config/env.js";
import { closeOraclePool, initOraclePool, withConnection } from "../src/config/oracle.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../../infrastructure/oracle/migrations");

function splitOracleStatements(sql: string): string[] {
  const withoutComments = sql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  return withoutComments
    .split(/;\s*(?:\r?\n|$)/)
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

async function runMigrations() {
  const env = loadEnv();
  const pool = await initOraclePool(env);
  if (!pool) {
    throw new Error("Oracle credentials are required to run migrations (ORACLE_USER, ORACLE_PASSWORD, ORACLE_CONNECT_STRING)");
  }

  const files = (await fs.readdir(MIGRATIONS_DIR))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  await withConnection(async (conn) => {
    const applied = new Set<string>();
    try {
      const res = await conn.execute<{ VERSION: string }>("SELECT version FROM schema_migrations");
      for (const row of res.rows ?? []) {
        applied.add(row.VERSION);
      }
    } catch {
      // schema_migrations does not exist yet — 0001 will create it
    }

    for (const file of files) {
      const version = file.split("_")[0];
      if (applied.has(version)) {
        console.log(`[skip] ${file} already applied`);
        continue;
      }

      const content = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      const checksum = crypto.createHash("sha256").update(content).digest("hex");
      const statements = splitOracleStatements(content);

      console.log(`[apply] ${file} (${statements.length} statements)`);
      for (const stmt of statements) {
        await conn.execute(stmt);
      }

      await conn.execute(
        `INSERT INTO schema_migrations (version, name, checksum) VALUES (:version, :name, :checksum)`,
        { version, name: file, checksum },
        { autoCommit: true }
      );
      console.log(`[done] ${file}`);
    }
  });

  await closeOraclePool();
}

runMigrations().catch(async (err) => {
  console.error("Migration failed:", err);
  await closeOraclePool();
  process.exit(1);
});
