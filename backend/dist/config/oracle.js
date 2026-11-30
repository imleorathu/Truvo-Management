import oracledb from "oracledb";
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsString = [oracledb.CLOB];
let pool = null;
export function isOracleConfigured(env) {
    return Boolean(env.ORACLE_USER && env.ORACLE_PASSWORD && env.ORACLE_CONNECT_STRING);
}
export function buildOraclePoolAttributes(env) {
    const config = {
        user: env.ORACLE_USER,
        password: env.ORACLE_PASSWORD,
        connectString: env.ORACLE_CONNECT_STRING,
        poolMin: env.ORACLE_POOL_MIN,
        poolMax: env.ORACLE_POOL_MAX,
        poolIncrement: env.ORACLE_POOL_INCREMENT,
        poolTimeout: env.ORACLE_POOL_TIMEOUT,
        queueTimeout: 10000,
        stmtCacheSize: 30,
    };
    if (env.ORACLE_WALLET_DIR) {
        config.configDir = env.ORACLE_WALLET_DIR;
        config.walletLocation = env.ORACLE_WALLET_DIR;
    }
    if (env.ORACLE_WALLET_PASSWORD) {
        config.walletPassword = env.ORACLE_WALLET_PASSWORD;
    }
    return config;
}
export async function initOraclePool(env) {
    if (!isOracleConfigured(env)) {
        return null;
    }
    if (pool) {
        return pool;
    }
    pool = await oracledb.createPool(buildOraclePoolAttributes(env));
    return pool;
}
export function getOraclePool() {
    if (!pool) {
        throw new Error("Oracle connection pool is not initialized");
    }
    return pool;
}
export async function withConnection(fn) {
    const connection = await getOraclePool().getConnection();
    try {
        return await fn(connection);
    }
    finally {
        await connection.close();
    }
}
export async function withTransaction(fn) {
    return withConnection(async (connection) => {
        try {
            const result = await fn(connection);
            await connection.commit();
            return result;
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
    });
}
export async function queryRows(sql, binds = {}) {
    return withConnection(async (connection) => {
        const result = await connection.execute(sql, binds, {
            outFormat: oracledb.OUT_FORMAT_OBJECT,
        });
        return (result.rows ?? []);
    });
}
export async function executeStatement(sql, binds = {}, autoCommit = true) {
    return withConnection(async (connection) => {
        const result = await connection.execute(sql, binds, { autoCommit });
        return result.rowsAffected ?? 0;
    });
}
export async function checkOracleHealth() {
    const start = Date.now();
    if (!pool) {
        return {
            ok: false,
            latencyMs: Date.now() - start,
            error: "Oracle connection pool is not configured or initialized",
        };
    }
    try {
        await withConnection(async (connection) => {
            await connection.execute("SELECT 1 AS ok FROM DUAL");
        });
        return {
            ok: true,
            latencyMs: Date.now() - start,
            poolOpen: pool.connectionsOpen,
            poolInUse: pool.connectionsInUse,
        };
    }
    catch (err) {
        return {
            ok: false,
            latencyMs: Date.now() - start,
            error: err instanceof Error ? err.message : "Oracle health check failed",
        };
    }
}
export async function closeOraclePool() {
    if (!pool)
        return;
    const activePool = pool;
    pool = null;
    await activePool.close(10);
}
//# sourceMappingURL=oracle.js.map