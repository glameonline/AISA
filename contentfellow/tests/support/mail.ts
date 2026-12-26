import { sys } from "@/lib/db";
/** Reads the link from the queued or sent test email. */
export async function mailToken(to: string, kind: "verify" | "reset") { const r = await sys`select payload->>'link' as l from jobs where kind = 'email' and payload->>'to' = ${to} order by id desc`; return r.map((x) => x.l as string).find((l) => l?.startsWith(`/${kind}?token=`))!.split("token=")[1]; }
