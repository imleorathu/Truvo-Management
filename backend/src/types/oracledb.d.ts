declare module "oracledb" {
  namespace oracledb {
    export interface PoolAttributes {
      user?: string;
      password?: string;
      connectString?: string;
      configDir?: string;
      walletLocation?: string;
      walletPassword?: string;
      poolMin?: number;
      poolMax?: number;
      poolIncrement?: number;
      poolTimeout?: number;
      poolPingInterval?: number;
      queueTimeout?: number;
      stmtCacheSize?: number;
      enableStatistics?: boolean;
    }

    export type BindParameters = Record<string, unknown> | unknown[];

    export interface ExecuteOptions {
      autoCommit?: boolean;
      outFormat?: number;
    }

    export interface Result<T = unknown> {
      rows?: T[];
      rowsAffected?: number;
    }

    export interface Connection {
      callTimeout?: number;
      execute<T = unknown>(
        sql: string,
        bindParams?: BindParameters,
        options?: ExecuteOptions
      ): Promise<Result<T>>;
      commit(): Promise<void>;
      rollback(): Promise<void>;
      close(): Promise<void>;
    }

    export interface Pool {
      connectionsOpen: number;
      connectionsInUse: number;
      getConnection(): Promise<Connection>;
      close(drainTime?: number): Promise<void>;
    }

    export const OUT_FORMAT_OBJECT: number;
    export const CLOB: number;
    export let outFormat: number;
    export let fetchAsString: number[];
    export function createPool(config: PoolAttributes): Promise<Pool>;
  }

  export default oracledb;
}
