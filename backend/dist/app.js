import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import { registerAuthRoutes } from "./routes/auth.routes.js";
import { registerDomainRoutes } from "./routes/domain.routes.js";
import { registerHealthRoutes } from "./routes/health.routes.js";
import { AppError } from "./utils/errors.js";
export async function buildApp(env) {
    const app = Fastify({
        trustProxy: env.TRUST_PROXY,
        logger: {
            level: env.LOG_LEVEL,
            redact: {
                paths: [
                    "req.headers.authorization",
                    "req.headers.cookie",
                    "req.body.password",
                    "req.body.token",
                ],
                censor: "[REDACTED]",
            },
        },
    });
    await app.register(helmet, {
        contentSecurityPolicy: false,
        crossOriginResourcePolicy: { policy: "same-site" },
    });
    await app.register(cors, {
        credentials: true,
        origin: (origin, callback) => {
            if (!origin) {
                callback(null, true);
                return;
            }
            if (env.ALLOWED_ORIGINS.includes(origin)) {
                callback(null, true);
                return;
            }
            callback(new Error("Origin not allowed by CORS policy"), false);
        },
    });
    await app.register(cookie, {
        secret: env.SESSION_SECRET,
    });
    await app.register(multipart, {
        limits: {
            fileSize: env.MAX_UPLOAD_BYTES,
            files: 1,
        },
    });
    await app.register(rateLimit, {
        max: 120,
        timeWindow: "1 minute",
    });
    app.setErrorHandler((error, request, reply) => {
        if (error instanceof AppError) {
            return reply.status(error.statusCode).send({
                error: {
                    code: error.code,
                    message: error.message,
                    details: error.details,
                    requestId: request.id,
                },
            });
        }
        request.log.error({ err: error, requestId: request.id }, "Unhandled backend error");
        return reply.status(500).send({
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "An unexpected error occurred",
                requestId: request.id,
            },
        });
    });
    await registerHealthRoutes(app, env);
    await registerAuthRoutes(app, env);
    await registerDomainRoutes(app, env);
    return app;
}
//# sourceMappingURL=app.js.map