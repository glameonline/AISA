import { sys } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await sys`select 1`; return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } }); } catch { return Response.json({ ok: false }, { status: 503 }); }
}
