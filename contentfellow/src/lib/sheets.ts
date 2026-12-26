// Mirrors operational records to Google Sheets. One row per record id, updated in place, so retries never duplicate.
import { createSign } from "node:crypto";
import { sys } from "./db";
import { env } from "./env";
import { recordUsage } from "./usage";

type Row = Record<string, string | number | null>;
/** Column lists are an allow-list: nothing outside them can reach the spreadsheet. No emails, phones, tokens, messages or payment details. */
export const SHEETS: Record<string, { columns: string[]; load: (id: string) => Promise<Row | undefined> }> = {
  "Brand registrations": { columns: ["ID", "Registered", "Name", "Type", "Country", "Plan", "Verification", "Status"], load: async (id) => (await sys`select public_id as "ID", created_at::date::text as "Registered", name as "Name", kind as "Type", country_code as "Country", plan_id as "Plan", verification as "Verification", status as "Status" from orgs where id = ${id}`)[0] as Row },
  "Creator registrations": { columns: ["ID", "Registered", "Display name", "Type", "City", "Country", "Profile status", "Verification"], load: async (id) => (await sys`select o.public_id as "ID", o.created_at::date::text as "Registered", c.display_name as "Display name", c.creator_type as "Type", p.name as "City", c.country_code as "Country", c.status as "Profile status", c.verification as "Verification" from orgs o join creators c on c.org_id = o.id left join places p on p.id = c.place_id where o.id = ${id} limit 1`)[0] as Row },
  Bookings: { columns: ["ID", "Created", "Brand ID", "Creator", "State", "Currency", "Agreed price", "Due"], load: async (id) => (await sys`select b.public_id as "ID", b.created_at::date::text as "Created", o.public_id as "Brand ID", c.slug as "Creator", b.state as "State", f.currency as "Currency", f.subtotal_minor / 100.0 as "Agreed price", b.due_date::text as "Due" from bookings b join orgs o on o.id = b.brand_org_id join creators c on c.id = b.creator_id join fee_snapshots f on f.id = b.fee_id where b.id = ${id}`)[0] as Row },
  Enquiries: { columns: ["ID", "Received", "Type", "Company", "Status"], load: async (id) => (await sys`select public_id as "ID", created_at::date::text as "Received", kind as "Type", company as "Company", status as "Status" from enquiries where id = ${id}`)[0] as Row },
  "Campaign status": { columns: ["ID", "Created", "Title", "Brand ID", "Status", "Mode", "Deadline"], load: async (id) => (await sys`select c.public_id as "ID", c.created_at::date::text as "Created", c.title as "Title", o.public_id as "Brand ID", c.status as "Status", c.mode as "Mode", c.deadline::text as "Deadline" from campaigns c join orgs o on o.id = c.org_id where c.id = ${id}`)[0] as Row },
  Performance: { columns: ["ID", "Published link", "Views", "Clicks", "Source"], load: async (id) => (await sys`select public_id as "ID", published_url as "Published link", report->>'views' as "Views", report->>'clicks' as "Clicks", report->>'source' as "Source" from bookings where id = ${id}`)[0] as Row },
  Revenue: { columns: ["ID", "Currency", "Agreed price", "Brand fee", "Creator commission", "Platform revenue", "Refunded", "State"], load: async (id) => (await sys`select b.public_id as "ID", f.currency as "Currency", f.subtotal_minor / 100.0 as "Agreed price", f.brand_fee_minor / 100.0 as "Brand fee", f.creator_fee_minor / 100.0 as "Creator commission", f.platform_fee_minor / 100.0 as "Platform revenue", coalesce((select sum(amount_minor) from payments where booking_id = b.id and kind = 'refund' and status = 'succeeded'), 0) / 100.0 as "Refunded", b.state as "State" from bookings b join fee_snapshots f on f.id = b.fee_id where b.id = ${id}`)[0] as Row },
};
/** A leading = + - @ would run as a formula when the sheet is opened. */
export const safeCell = (v: unknown) => { const s = v == null ? "" : String(v); return /^[=+\-@\t\r]/.test(s) && typeof v !== "number" ? "'" + s : v ?? ""; };

export interface SheetWriter { upsert(sheet: string, columns: string[], id: string, row: Row): Promise<void> }
const sandbox: SheetWriter = { async upsert(sheet, _c, id, row) { await sys`insert into sheet_sandbox (sheet, record_id, row) values (${sheet}, ${id}, ${sys.json(row)}) on conflict (sheet, record_id) do update set row = excluded.row, updated_at = now()`; } };

let token: { value: string; until: number } | null = null;
async function google(path: string, method = "GET", body?: unknown) {
  if (!token || token.until < Date.now()) {
    const sa = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON!), now = Math.floor(Date.now() / 1000), b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const head = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
    const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(10_000), headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${createSign("RSA-SHA256").update(head).sign(sa.private_key, "base64url")}` }) });
    if (!r.ok) throw new Error(`Google sign-in failed (${r.status})`);
    token = { value: (await r.json()).access_token, until: Date.now() + 3_000_000 };
  }
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${env.GOOGLE_SHEET_ID}${path}`, { method, signal: AbortSignal.timeout(15_000), headers: { authorization: `Bearer ${token.value}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  await recordUsage("google_sheets", method, { error: !r.ok });
  if (!r.ok) throw new Error(`Google Sheets answered ${r.status}`);
  return r.json();
}
/** Google adapter. Written to the public API; not exercised here because no service account was available. */
const live: SheetWriter = {
  async upsert(sheet, columns, id, row) {
    // One writer per sheet at a time, or two new rows could land on the same line.
    await sys.begin(async (sql) => {
      await sql`select pg_advisory_xact_lock(hashtext(${"sheet:" + sheet}))`;
      const tab = encodeURIComponent(`'${sheet}'`);
      const meta = await google("?fields=sheets.properties.title");
      if (!meta.sheets?.some((s: { properties: { title: string } }) => s.properties.title === sheet)) await google(":batchUpdate", "POST", { requests: [{ addSheet: { properties: { title: sheet } } }] });
      const ids: string[][] = (await google(`/values/${tab}!A:A`)).values ?? [];
      if (!ids.length) { await google(`/values/${tab}!A1?valueInputOption=RAW`, "PUT", { values: [columns] }); ids.push(["ID"]); }
      const at = ids.findIndex((r) => r[0] === id), line = (at > 0 ? at : ids.length) + 1;
      await google(`/values/${tab}!A${line}?valueInputOption=RAW`, "PUT", { values: [columns.map((c) => safeCell(row[c]))] });
    });
  },
};
let writer: SheetWriter | null | undefined;
export const setSheetWriter = (w: SheetWriter | null | undefined) => { writer = w; }; // tests
export async function syncRecord(sheet: string, id: string) {
  const w = writer !== undefined ? writer : env.SHEETS_PROVIDER === "off" ? null : env.SHEETS_PROVIDER === "google" ? live : sandbox;
  const def = SHEETS[sheet];
  if (!w || !def) return;
  const row = await def.load(id);
  if (!row) return;
  const clean = Object.fromEntries(def.columns.map((c) => [c, row[c] ?? null])) as Row;
  await w.upsert(sheet, def.columns, String(row.ID), clean);
}
