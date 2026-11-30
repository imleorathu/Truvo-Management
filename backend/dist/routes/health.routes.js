import { checkOracleHealth } from "../config/oracle.js";
export async function registerHealthRoutes(app, env) {
    app.get("/api/v1/health/live", async () => {
        return {
            status: "ok",
            service: "truvo-backend",
            timestamp: new Date().toISOString(),
        };
    });
    app.get("/api/v1/health/ready", async (_request, reply) => {
        const db = await checkOracleHealth();
        const statusCode = db.ok ? 200 : 503;
        return reply.status(statusCode).send({
            status: db.ok ? "ready" : "degraded",
            service: "truvo-backend",
            database: db,
            timestamp: new Date().toISOString(),
        });
    });
    app.get("/api/v1/health/version", async () => {
        return {
            service: "truvo-backend",
            version: env.APP_VERSION,
            environment: env.NODE_ENV,
            node: process.version,
        };
    });
}
//# sourceMappingURL=health.routes.js.map