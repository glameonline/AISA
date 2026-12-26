import { sys, type Sql } from "./db";
/** Queue a background job. Pass the open transaction so the job exists only if the change commits. */
export async function enqueue(kind: string, payload: Record<string, unknown>, opts: { dedupe?: string; runAt?: Date; sql?: Sql } = {}) {
  const sql = opts.sql ?? sys;
  await sql`insert into jobs (kind, payload, dedupe_key, run_at) values (${kind}, ${sql.json(payload as never)}, ${opts.dedupe ?? null}, ${opts.runAt ?? new Date()})
    on conflict (dedupe_key) do nothing`;
}
type Handler = (payload: Record<string, any>) => Promise<void>; // eslint-disable-line @typescript-eslint/no-explicit-any
export const backoffSeconds = (attempt: number) => Math.min(3600, 5 * 2 ** attempt);

/** Claims and runs up to `n` due jobs. Several workers can run at once (SKIP LOCKED). */
export async function runJobs(handlers: Record<string, Handler>, n = 20) {
  await sys`update jobs set status = 'queued', locked_at = null where status = 'running' and locked_at < now() - interval '10 minutes'`; // crashed worker
  const claimed = await sys`update jobs set status = 'running', locked_at = now(), attempts = attempts + 1
    where id in (select id from jobs where status = 'queued' and run_at <= now() order by run_at for update skip locked limit ${n}) returning *`;
  let failed = 0;
  await Promise.all(claimed.map(async (j) => {
    try {
      const h = handlers[j.kind];
      if (!h) throw new Error(`no handler for ${j.kind}`);
      await h(j.payload);
      await sys`update jobs set status = 'done', finished_at = now(), last_error = null where id = ${j.id}`;
    } catch (e) {
      failed++;
      const msg = String((e as Error).message ?? e).slice(0, 500);
      const dead = j.attempts >= j.max_attempts;
      await sys`update jobs set status = ${dead ? "dead" : "queued"}, last_error = ${msg}, locked_at = null, run_at = now() + make_interval(secs => ${backoffSeconds(j.attempts)}) where id = ${j.id}`;
      if (dead || j.attempts === 3) {
        const { notifyAdmin } = await import("./notify");
        await notifyAdmin({ category: j.kind === "sheet_sync" ? "sheets_failure" : "integration_failure", priority: "high", title: j.kind === "sheet_sync" ? "Google Sheets sync is failing" : `Background job failing: ${j.kind}`, body: msg, link: "/admin/integrations", dedupe: `jobfail:${j.kind}:${new Date().toISOString().slice(0, 13)}` });
      }
    }
  }));
  return { ran: claimed.length, failed };
}
