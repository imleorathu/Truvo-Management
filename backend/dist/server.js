import { loadEnv } from "./config/env.js";
import { closeOraclePool, initOraclePool, isOracleConfigured } from "./config/oracle.js";
import { buildApp } from "./app.js";
async function start() {
    const env = loadEnv();
    const app = await buildApp(env);
    if (isOracleConfigured(env)) {
        await initOraclePool(env);
        app.log.info({ poolMin: env.ORACLE_POOL_MIN, poolMax: env.ORACLE_POOL_MAX }, "Oracle Autonomous Database Thin-mode pool initialized");
    }
    else {
        app.log.warn("Oracle DB environment variables are not set; /api/v1/health/ready will report 503");
    }
    let shuttingDown = false;
    const shutdown = async (signal) => {
        if (shuttingDown)
            return;
        shuttingDown = true;
        app.log.info({ signal }, "Graceful shutdown initiated");
        try {
            await app.close();
            await closeOraclePool();
            process.exit(0);
        }
        catch (err) {
            app.log.error({ err }, "Error during graceful shutdown");
            process.exit(1);
        }
    };
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
    process.on("SIGINT", () => void shutdown("SIGINT"));
    await app.listen({ host: env.HOST, port: env.PORT });
}
start().catch((err) => {
    console.error("Fatal startup error:", err);
    process.exit(1);
});
//# sourceMappingURL=server.js.map