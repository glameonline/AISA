import { rm } from "node:fs/promises";
import { join } from "node:path";
import { sys } from "./db";
import { env } from "./env";
import { bad } from "./errors";
import { audit } from "./audit";
/** Everything we hold about one person, without other people's private details or any secret. */
export async function exportUser(userId: string) {
  const [account] = await sys`select public_id, email, name, status, email_verified_at, marketing_opt_in, created_at, last_login_at from users where id = ${userId}`;
  const orgs = await sys`select o.id, o.public_id, o.kind, o.name, o.country_code, o.created_at, m.role from org_members m join orgs o on o.id = m.org_id where m.user_id = ${userId}`;
  const ids = orgs.map((o) => o.id);
  return {
    exportedAt: new Date().toISOString(), account, accounts: orgs,
    businesses: await sys`select name, address, website, city, country_code, profile from businesses where org_id = any(${ids})`,
    creatorProfiles: await sys`select c.slug, c.display_name, c.headline, c.bio, c.languages, c.audience, c.starting_minor, c.currency, (select jsonb_agg(jsonb_build_object('platform', platform, 'handle', handle, 'followers', followers, 'source', metric_source)) from channels where creator_id = c.id) as channels from creators c where c.org_id = any(${ids})`,
    campaigns: await sys`select public_id, title, summary, status, created_at from campaigns where org_id = any(${ids})`,
    messagesSent: await sys`select body, created_at from messages where sender_id = ${userId} order by created_at`,
    bookings: await sys`select b.public_id, b.state, b.created_at, b.contract - 'brandTotalMinor' - 'creatorNetMinor' as contract from bookings b join creators c on c.id = b.creator_id where b.brand_org_id = any(${ids}) or c.org_id = any(${ids})`,
    sessions: await sys`select user_agent, created_at, last_seen_at from sessions where user_id = ${userId}`,
    notifications: await sys`select title, created_at from notifications where user_id = ${userId}`,
  };
}
/** Erases personal data. Financial records stay, without the person's details, because tax law requires them. */
export async function eraseUser(userId: string, staffId: string) {
  const orgs = (await sys`select o.id from org_members m join orgs o on o.id = m.org_id where m.user_id = ${userId} and not exists (select 1 from org_members x where x.org_id = m.org_id and x.user_id <> ${userId})`).map((r) => r.id);
  const [live] = await sys`select 1 from bookings b join creators c on c.id = b.creator_id where (b.brand_org_id = any(${orgs}) or c.org_id = any(${orgs})) and b.state not in ('completed','cancelled','refunded') limit 1`;
  if (live) throw bad("This account has an active booking. Finish, cancel or refund it first.");
  const files = await sys.begin(async (sql) => {
    const files = await sql`select storage_key from uploads where org_id = any(${orgs})`;
    await sql`update messages set body = '[deleted]', upload_id = null where sender_id = ${userId}`;
    await sql`update submissions s set upload_id = null, note = '' where upload_id in (select id from uploads where org_id = any(${orgs}))`;
    await sql`update creators set display_name = 'Deleted creator', slug = 'deleted-' || substr(id::text, 1, 8), headline = '', bio = '', avatar_upload_id = null, place_id = null, geog = null, audience = '{}', status = 'suspended', name_public = false, links_public = false where org_id = any(${orgs})`;
    await sql`delete from channels where creator_id in (select id from creators where org_id = any(${orgs}))`;
    await sql`delete from creator_private where creator_id in (select id from creators where org_id = any(${orgs}))`;
    await sql`delete from uploads where org_id = any(${orgs})`; await sql`delete from businesses where org_id = any(${orgs})`; await sql`delete from saved_searches where org_id = any(${orgs})`; await sql`delete from shortlists where org_id = any(${orgs})`;
    await sql`update campaigns set status = 'closed' where org_id = any(${orgs})`;
    await sql`update orgs set name = 'Deleted account', status = 'closed', payout_ref = null, payout_ready = false where id = any(${orgs})`;
    await sql`delete from email_outbox where to_email = (select email from users where id = ${userId})`;
    await sql`delete from jobs where kind = 'email' and payload->>'to' = (select email::text from users where id = ${userId})`;
    await sql`delete from notifications where user_id = ${userId}`; await sql`delete from sessions where user_id = ${userId}`; await sql`delete from auth_tokens where user_id = ${userId}`; await sql`delete from org_members where user_id = ${userId}`;
    await sql`update enquiries set name = 'Deleted', email = 'deleted@invalid.example', message = '[deleted]' where user_id = ${userId}`;
    await sql`update users set email = 'deleted-' || id || '@invalid.example', name = 'Deleted user', password_hash = 'x', mfa_secret_enc = null, recovery_hashes = '{}', status = 'deleted', marketing_opt_in = false where id = ${userId}`;
    await sql`update privacy_requests set status = 'done', done_at = now() where user_id = ${userId} and kind = 'delete' and status = 'open'`;
    await audit("staff", staffId, "privacy.erased", userId, {}, sql);
    return files;
  });
  for (const f of files) await rm(join(env.UPLOAD_DIR, f.storage_key), { force: true });
}
