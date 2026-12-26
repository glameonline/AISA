import { asUser, sys, type Sql, type Who } from "./db";
import { AppError, bad, notFound } from "./errors";
import { isBrand, type Viewer } from "./auth";
import { notifyOrg } from "./notify";
import { securityEvent } from "./audit";

/** Contact details stay hidden until a booking is paid, which keeps both sides covered by the platform's records and disputes process. */
export function maskContacts(text: string) {
  let masked = false;
  const out = text.replace(/[\w.+-]+\s*(?:@|\(at\)|\[at\])\s*[\w-]+(?:\s*(?:\.|\(dot\)|\[dot\])\s*[a-z]{2,})+/gi, () => { masked = true; return "[email hidden]"; })
    .replace(/(?<![\w£$€])(?:\+|00)?\d(?:[\s().-]?\d){9,13}(?!\w)/g, () => { masked = true; return "[phone hidden]"; });
  return { text: out, masked };
}
export async function conversationFor(sql: Sql, brandOrgId: string, creatorId: string, campaignId: string | null) {
  const [c] = await sql`insert into conversations (brand_org_id, creator_id, campaign_id) values (${brandOrgId}, ${creatorId}, ${campaignId})
    on conflict (brand_org_id, creator_id, coalesce(campaign_id, '00000000-0000-0000-0000-000000000000')) do update set brand_org_id = excluded.brand_org_id returning id, blocked_by`;
  return c as unknown as { id: string; blocked_by: string | null };
}
export async function systemMessage(sql: Sql, conversationId: string, body: string, offerId: string | null = null) {
  await sql`insert into messages (conversation_id, kind, body, offer_id) values (${conversationId}, ${offerId ? "offer" : "system"}, ${body}, ${offerId})`;
  await sql`update conversations set last_message_at = now() where id = ${conversationId}`;
}
export async function startConversation(v: Viewer, creatorId: string, campaignId: string | null) {
  if (!isBrand(v.org)) throw bad("Creators can message a brand after applying or receiving an offer.");
  const [c] = await sys`select org_id, claim from creators where id = ${creatorId} and status = 'approved'`;
  if (!c) throw notFound("That creator");
  if (c.claim === "unclaimed" || !c.org_id) throw bad("This profile has not been claimed by its creator yet, so it cannot receive messages.", "unclaimed");
  return conversationFor(sys, v.org!.id, creatorId, campaignId);
}
export async function sendMessage(v: Viewer, conversationId: string, body: string, uploadId: string | null) {
  const who: Who = { userId: v.userId, orgId: v.org!.id };
  const c = await asUser(who, async (sql) => {
    const [c] = await sql`select c.*, exists (select 1 from bookings b where b.brand_org_id = c.brand_org_id and b.creator_id = c.creator_id and b.state not in ('awaiting_contract','awaiting_payment','cancelled')) as paid from conversations c where id = ${conversationId}`;
    if (!c) throw notFound("That conversation");
    if (c.blocked_by) throw new AppError(403, "blocked", "This conversation is closed.");
    if (uploadId && !(await sql`select 1 from uploads where id = ${uploadId} and user_id = ${v.userId}`).length) throw notFound("That file");
    const [recent] = await sql`select count(*)::int as n from messages where conversation_id = ${conversationId} and sender_id = ${v.userId} and body = ${body} and created_at > now() - interval '10 minutes'`;
    if (recent.n >= 2) throw bad("You already sent that message.", "duplicate");
    const m = c.paid ? { text: body, masked: false } : maskContacts(body);
    await sql`insert into messages (conversation_id, sender_org_id, sender_id, body, upload_id) values (${conversationId}, ${v.org!.id}, ${v.userId}, ${m.text}, ${uploadId})`;
    return { ...c, masked: m.masked } as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  });
  await sys`update conversations set last_message_at = now() where id = ${conversationId}`;
  if (c.masked) await securityEvent("contact_masked", v.userId, null, { conversationId });
  const [o] = await sys`select org_id from creators where id = ${c.creator_id}`;
  const other = c.brand_org_id === v.org!.id ? o.org_id : c.brand_org_id;
  await notifyOrg(other, { category: "message", title: `New message from ${v.org!.name}`, link: `/messages?c=${conversationId}`, dedupe: `msg:${conversationId}:${Math.floor(Date.now() / 600_000)}` });
  return { masked: c.masked as boolean };
}
export async function listConversations(v: Viewer) {
  return asUser({ userId: v.userId, orgId: v.org!.id }, (sql) => sql`select c.id, c.last_message_at, c.blocked_by, cr.display_name as creator, cr.slug, o.name as brand, ca.title as campaign,
      (select body from messages m where m.conversation_id = c.id order by created_at desc limit 1) as last,
      (select count(*)::int from messages m where m.conversation_id = c.id and m.sender_id is distinct from ${v.userId} and m.created_at > coalesce((select read_at from conversation_reads r where r.conversation_id = c.id and r.user_id = ${v.userId}), '-infinity')) as unread
    from conversations c join creators cr on cr.id = c.creator_id left join orgs o on o.id = c.brand_org_id left join campaigns ca on ca.id = c.campaign_id
    order by c.last_message_at desc nulls last limit 100`);
}
export async function readConversation(v: Viewer, id: string) {
  return asUser({ userId: v.userId, orgId: v.org!.id }, async (sql) => {
    const [c] = await sql`select id, blocked_by, brand_org_id, creator_id from conversations where id = ${id}`;
    if (!c) throw notFound("That conversation");
    const rows = await sql`select m.id, m.kind, m.body, m.created_at, m.sender_id = ${v.userId} as mine, m.sender_org_id = ${v.org!.id} as ours, m.upload_id, u.filename, d.id as deal_id from messages m left join uploads u on u.id = m.upload_id left join offers o on o.id = m.offer_id left join deals d on d.id = o.deal_id where conversation_id = ${id} order by m.created_at desc limit 200`;
    await sql`insert into conversation_reads (conversation_id, user_id) values (${id}, ${v.userId}) on conflict (conversation_id, user_id) do update set read_at = now()`;
    return { conversation: c, messages: [...rows].reverse() };
  }).then(async (r) => {
    const [other] = await sys`select max(r.read_at) as at from conversation_reads r where r.conversation_id = ${id} and not exists (select 1 from org_members m where m.user_id = r.user_id and m.org_id = ${v.org!.id})`;
    return { ...r, readAt: other.at as Date | null };
  });
}
export async function blockConversation(v: Viewer, id: string, block: boolean) {
  await asUser({ userId: v.userId, orgId: v.org!.id }, async (sql) => { if (!(await sql`select 1 from conversations where id = ${id}`).length) throw notFound("That conversation"); });
  if (block) await sys`update conversations set blocked_by = ${v.org!.id} where id = ${id} and blocked_by is null`;
  else await sys`update conversations set blocked_by = null where id = ${id} and blocked_by = ${v.org!.id}`;
}
