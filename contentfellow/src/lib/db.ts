import postgres from "postgres";
import { env } from "./env";

const options = {
  max: 10,
  idle_timeout: 30,
  onnotice: () => {},
  types: {
    int8: { to: 20, from: [20], parse: (v: string) => Number(v), serialize: (v: number) => String(v) },
    numeric: { to: 1700, from: [1700], parse: (v: string) => Number(v), serialize: (v: number) => String(v) },
    date: { to: 1082, from: [1082], parse: (v: string) => v, serialize: (v: string) => v }, // keep plain YYYY-MM-DD
  },
};

type Pools = { app: postgres.Sql; sys: postgres.Sql };
const g = globalThis as unknown as { __cfdb?: Pools };
const pools: Pools = (g.__cfdb ??= {
  app: postgres(env.APP_DATABASE_URL, options) as unknown as postgres.Sql,
  sys: postgres(env.SYSTEM_DATABASE_URL, options) as unknown as postgres.Sql,
});

export type Sql = postgres.Sql | postgres.TransactionSql;
export type Tx = postgres.TransactionSql;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

/** Bypasses row-level security. Use only after the application has authorised the caller. */
export const sys = pools.sys;

export interface Who { userId?: string | null; orgId?: string | null }

/** Runs queries as the signed-in user (or a guest). Postgres row-level security applies. */
export function asUser<T>(who: Who | null, fn: (sql: Tx) => Promise<T>): Promise<T> {
  return pools.app.begin(async (tx) => {
    await tx`select set_config('app.user_id', ${who?.userId ?? ""}, true), set_config('app.org_id', ${who?.orgId ?? ""}, true)`;
    return fn(tx);
  }) as Promise<T>;
}

export const closeDb = () => Promise.all([pools.app.end(), pools.sys.end()]);
