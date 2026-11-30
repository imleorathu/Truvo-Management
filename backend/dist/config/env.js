import { z } from "zod";
const booleanString = z
    .union([z.boolean(), z.string()])
    .transform((val) => {
    if (typeof val === "boolean")
        return val;
    return val.toLowerCase() === "true" || val === "1";
});
const envSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    APP_VERSION: z.string().default("1.0.0"),
    LOG_LEVEL: z
        .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
        .default("info"),
    ALLOWED_ORIGINS: z
        .string()
        .default("http://localhost:3000")
        .transform((raw) => raw
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)),
    SESSION_COOKIE_NAME: z.string().default("truvo_session"),
    CSRF_COOKIE_NAME: z.string().default("truvo_csrf"),
    SESSION_SECRET: z
        .string()
        .min(32, "SESSION_SECRET must be at least 32 characters")
        .default("dev-only-insecure-session-secret-replace-in-production-32chars"),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
    COOKIE_SECURE: booleanString.default(false),
    COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),
    TRUST_PROXY: booleanString.default(true),
    ORACLE_USER: z.string().default(""),
    ORACLE_PASSWORD: z.string().default(""),
    ORACLE_CONNECT_STRING: z.string().default(""),
    ORACLE_WALLET_DIR: z.string().default("/run/secrets/oracle-wallet"),
    ORACLE_WALLET_PASSWORD: z.string().default(""),
    ORACLE_POOL_MIN: z.coerce.number().int().min(0).max(10).default(1),
    ORACLE_POOL_MAX: z.coerce.number().int().min(1).max(15).default(5),
    ORACLE_POOL_INCREMENT: z.coerce.number().int().min(1).max(4).default(1),
    ORACLE_POOL_TIMEOUT: z.coerce.number().int().min(10).max(300).default(60),
    OCI_REGION: z.string().default("ap-singapore-1"),
    OCI_NAMESPACE: z.string().default(""),
    OCI_BUCKET_NAME: z.string().default("truvo-assets"),
    OCI_AUTH_MODE: z.enum(["instance_principal", "api_key"]).default("instance_principal"),
    OCI_TENANCY_OCID: z.string().default(""),
    OCI_USER_OCID: z.string().default(""),
    OCI_FINGERPRINT: z.string().default(""),
    OCI_PRIVATE_KEY_PATH: z.string().default("/run/secrets/oci-api-key.pem"),
    MAX_UPLOAD_BYTES: z.coerce.number().int().min(1024).max(104857600).default(26214400),
});
export function loadEnv(source = process.env) {
    const parsed = envSchema.parse(source);
    if (parsed.NODE_ENV === "production") {
        if (parsed.SESSION_SECRET.startsWith("dev-only-")) {
            throw new Error("SESSION_SECRET must be explicitly configured in production");
        }
        if (parsed.ALLOWED_ORIGINS.includes("*")) {
            throw new Error("ALLOWED_ORIGINS cannot include wildcard '*' in production");
        }
    }
    return parsed;
}
//# sourceMappingURL=env.js.map