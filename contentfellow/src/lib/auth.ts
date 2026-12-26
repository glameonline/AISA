import { hash, verify } from "@node-rs/argon2";
import { decrypt, encrypt, newTotpSecret, publicId, randomToken, sha256, verifyTotp } from "./crypto";
import { sys, type Sql } from "./db";
import { env, isDemo } from "./env";
import { AppError, bad } from "./errors";
import { audit, securityEvent } from "./audit";
import { enqueue } from "./jobs";
import { notifyAdmin, syncSheet } from "./notify";

const ARGON = { memoryCost: 19_456, timeCost: 2, parallelism: 1 }; // OWASP minimum for Argon2id
export const hashPassword = (p: string) => hash(p, ARGON);
let dummy: Promise<string> | undefined;

const COMMON = new Set(["password1234", "123456789012", "contentfellow", "qwertyuiop12", "letmein12345", "passwordpassword"]);
export function checkPassword(p: string, email: string) {
  if (p.length < 12) throw bad("Use at least 12 characters for your password.", "weak_password");
  if (p.length > 200) throw bad("That password is too long.", "weak_password");
  if (COMMON.has(p.toLowerCase()) || p.toLowerCase().includes(email.split("@")[0].toLowerCase()) && email.split("@")[0].length > 4 || new Set(p).size < 5) throw bad("That password is too easy to guess. Try a short phrase only you know.", "weak_password");
}

export const SESSION_COOKIE = env.APP_URL.startsWith("https") ? "__Host-cf_session" : "cf_session";
const SESSION_DAYS = 30, STAFF_HOURS = 12;

export interface OrgRef { id: string; publicId: string; kind: "brand" | "agency" | "creator" | "network"; name: string; role: string; creatorId: string | null; creatorSlug: string | null; planId: string | null; country: string | null; isDemo: boolean }
export interface Viewer {
  userId: string; publicId: string; email: string; name: string; emailVerified: boolean;
  staffRole: "owner" | "finance" | "support" | "moderator" | null; mfaEnabled: boolean; mfaPassed: boolean; stepupAt: Date | null;
  sessionId: string; org: OrgRef | null; orgs: OrgRef[];
}
export const isBrand = (o: OrgRef | null) => o?.kind === "brand" || o?.kind === "agency";
export const isCreator = (o: OrgRef | null) => o?.kind === "creator" || o?.kind === "network";

export async function viewerFromToken(token: string | undefined): Promise<Viewer | null> {
  if (!token) return null;
  const [s] = await sys`select s.id as sid, s.active_org_id, s.mfa_at, s.stepup_at, s.last_seen_at, u.* from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${sha256(token)} and s.revoked_at is null and s.expires_at > now() and u.status = 'active'`;
  if (!s) return null;
  if (Date.now() - s.last_seen_at.getTime() > 300_000) await sys`update sessions set last_seen_at = now() where id = ${s.sid}`;
  const orgs = (await sys`select o.id, o.public_id as "publicId", o.kind, o.name, m.role, o.plan_id as "planId", o.country_code as country, o.is_demo as "isDemo", c.id as "creatorId", c.slug as "creatorSlug"
    from org_members m join orgs o on o.id = m.org_id and o.status = 'active'
    left join lateral (select id, slug from creators where org_id = o.id order by created_at limit 1) c on o.kind in ('creator','network')
    where m.user_id = ${s.id} order by o.created_at`) as unknown as OrgRef[];
  return {
    userId: s.id, publicId: s.public_id, email: s.email, name: s.name, emailVerified: !!s.email_verified_at,
    staffRole: s.staff_role, mfaEnabled: !!s.mfa_enabled_at, mfaPassed: !!s.mfa_at, stepupAt: s.stepup_at,
    sessionId: s.sid, orgs, org: orgs.find((o) => o.id === s.active_org_id) ?? orgs[0] ?? null,
  };
}

export async function createSession(userId: string, staff: boolean, ua: string, ip: string, mfa: boolean) {
  const token = randomToken();
  await sys`insert into sessions (token_hash, user_id, user_agent, ip_hash, mfa_at, stepup_at, expires_at) values (${sha256(token)}, ${userId}, ${ua.slice(0, 200)}, ${ip},
    ${mfa ? new Date() : null}, ${mfa ? new Date() : null}, now() + make_interval(hours => ${staff ? STAFF_HOURS : SESSION_DAYS * 24}))`;
  return token;
}

async function sendToken(userId: string, email: string, purpose: "verify_email" | "reset_password", sql: Sql = sys) {
  const t = randomToken();
  await sql`delete from auth_tokens where user_id = ${userId} and purpose = ${purpose}`;
  await sql`insert into auth_tokens (token_hash, user_id, purpose, expires_at) values (${sha256(t)}, ${userId}, ${purpose}, now() + make_interval(hours => ${purpose === "verify_email" ? 48 : 1}))`;
  const verifyMail = purpose === "verify_email";
  await enqueue("email", { to: email, template: purpose, subject: verifyMail ? "Confirm your email address" : "Reset your password",
    body: verifyMail ? "Confirm your email so you can send offers and messages. The link works for 48 hours." : "Use the link below to choose a new password. It works once, for one hour. If you did not ask for this, ignore this email.",
    link: `/${verifyMail ? "verify" : "reset"}?token=${t}` }, { sql });
}

export interface RegisterInput { email: string; password: string; name: string; kind: "brand" | "agency" | "creator" | "network"; orgName: string; countryCode: string; placeId?: number | null; marketing?: boolean; creatorType?: string }
export async function registerOrg(sql: Sql, userId: string, i: Omit<RegisterInput, "email" | "password">) {
  const creator = i.kind === "creator" || i.kind === "network";
  const pid = publicId(creator ? "CR" : "BR");
  const [org] = await sql`insert into orgs (public_id, kind, name, country_code, place_id, plan_id, is_demo) values (${pid}, ${i.kind}, ${i.orgName}, ${i.countryCode}, ${i.placeId ?? null}, ${creator ? "creator_free" : "brand_free"}, ${isDemo}) returning id`;
  await sql`insert into org_members (org_id, user_id, role) values (${org.id}, ${userId}, 'owner')`;
  if (creator) await createCreatorProfile(sql, org.id, i.orgName, i.countryCode, i.placeId ?? null, i.creatorType);
  else await sql`insert into shortlists (org_id) values (${org.id})`;
  await notifyAdmin({ category: creator ? "new_creator" : "new_brand", title: `New ${creator ? "creator" : "brand"} registered: ${i.orgName}`, body: `${pid}, ${i.countryCode}`, link: creator ? "/admin/creators" : "/admin/brands", dedupe: `reg:${org.id}`, sql });
  await syncSheet(creator ? "Creator registrations" : "Brand registrations", org.id, sql);
  await audit("user", userId, "org.registered", org.id, { kind: i.kind }, sql);
  return org.id as string;
}
export const RESERVED_SLUGS = new Set(["sponsorships", "deals", "channels", "packages", "media-kit", "campaigns", "messages", "analytics", "earnings", "settings", "onboarding", "admin", "brand", "api", "new", "me"]);
export async function uniqueSlug(sql: Sql, name: string) {
  const base = (name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)) || "creator";
  for (let n = 1; n < 50; n++) {
    const s = n === 1 && base.length > 1 ? base : `${base}-${n === 1 ? 1 : n}`;
    if (!RESERVED_SLUGS.has(s) && !(await sql`select 1 from creators where slug = ${s}`).length) return s;
  }
  return `${base}-${randomToken(4).toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
}
export async function createCreatorProfile(sql: Sql, orgId: string, name: string, cc: string, placeId: number | null, type = "influencer") {
  const [org] = await sql`select is_demo from orgs where id = ${orgId}`;
  const [c] = await sql`insert into creators (org_id, slug, display_name, country_code, place_id, geog, creator_type, currency, is_demo)
    values (${orgId}, ${await uniqueSlug(sql, name)}, ${name}, ${cc}, ${placeId}, (select geog from places where id = ${placeId}), ${type},
      coalesce((select currency from countries where code = ${cc} and currency in ('GBP','USD','EUR')), 'GBP'), ${org.is_demo}) returning id`;
  await sql`insert into creator_private (creator_id) values (${c.id})`;
  return c.id as string;
}

export async function register(i: RegisterInput, ua: string, ip: string) {
  checkPassword(i.password, i.email);
  const pw = await hashPassword(i.password);
  const res = await sys.begin(async (sql) => {
    const [u] = await sql`insert into users (public_id, email, name, password_hash, adult_confirmed_at, terms_version, marketing_opt_in)
      values (${publicId("US")}, ${i.email}, ${i.name}, ${pw}, now(), 'draft-1', ${!!i.marketing}) on conflict (email) do nothing returning id`;
    if (!u) return null;
    await registerOrg(sql, u.id, i);
    await sendToken(u.id, i.email, "verify_email", sql);
    return u.id as string;
  });
  // An existing address is not told so on screen and its owner gets an email. The next step still differs from a new account, so a patient visitor could infer it; see KNOWN_LIMITATIONS.md.
  if (!res) {
    await enqueue("email", { to: i.email, template: "already_registered", subject: "You already have an account", body: "Someone, probably you, tried to register with this email address. Log in or reset your password instead.", link: "/login" }, { dedupe: `already:${sha256(i.email)}:${new Date().toISOString().slice(0, 10)}` });
    return null;
  }
  return createSession(res, false, ua, ip, false);
}

export async function login(email: string, password: string, code: string | undefined, ua: string, ip: string): Promise<{ token: string; next: string } | { mfa: true }> {
  const wrong = () => new AppError(401, "bad_login", "That email and password do not match. Check them and try again.");
  const [u] = await sys`select * from users where email = ${email} and status = 'active'`;
  if (!u) { await verify(await (dummy ??= hashPassword("not a real password")), password); throw wrong(); }
  if (u.locked_until && u.locked_until > new Date()) throw new AppError(429, "locked", "Too many failed attempts. Try again in 15 minutes or reset your password.");
  const fail = async () => {
    const [r] = await sys`update users set failed_logins = failed_logins + 1, locked_until = case when failed_logins + 1 >= 8 then now() + interval '15 minutes' end where id = ${u.id} returning failed_logins`;
    await securityEvent("login_failed", u.id, ip);
    if (r.failed_logins === 8) await notifyAdmin({ category: "suspicious_activity", priority: "high", title: "Account locked after repeated failed logins", body: u.public_id, link: "/admin/security", dedupe: `lock:${u.id}:${new Date().toISOString().slice(0, 13)}` });
  };
  if (!(await verify(u.password_hash, password))) { await fail(); throw wrong(); }
  let mfa = false;
  if (u.mfa_enabled_at) {
    if (!code) return { mfa: true };
    if (!(await consumeMfa(u.id, code))) { await fail(); throw new AppError(401, "bad_code", "That code is not right. Check your authenticator app and try again."); }
    mfa = true;
  }
  await sys`update users set failed_logins = 0, locked_until = null, last_login_at = now() where id = ${u.id}`;
  await warnNewDevice(u.id, u.email, ua, ip);
  const token = await createSession(u.id, !!u.staff_role, ua, ip, mfa);
  const v = (await viewerFromToken(token))!;
  return { token, next: homeFor(v) };
}
/** Tells the owner about a login from a browser they have not used before. Version numbers are ignored so updates do not trigger it. */
async function warnNewDevice(userId: string, email: string, ua: string, ip: string) {
  const [s] = await sys`select count(*)::int as n, coalesce(bool_or(regexp_replace(user_agent, '[0-9.]+', '', 'g') = regexp_replace(${ua.slice(0, 200)}, '[0-9.]+', '', 'g')), false) as known from sessions where user_id = ${userId}`;
  if (!s.n || s.known) return;
  await securityEvent("login_new_device", userId, ip);
  await enqueue("email", { to: email, template: "new_device", subject: "New login to your account", body: `Someone logged in from a browser you have not used before, on ${new Date().toUTCString()}. If this was you, there is nothing to do. If not, change your password and end your other sessions now.`, link: "/account" });
}
export const homeFor = (v: Viewer) => (v.staffRole ? "/admin" : isCreator(v.org) ? "/creator" : "/brand");

/** Checks a TOTP or a one-time recovery code. Each works once. */
async function consumeMfa(userId: string, code: string): Promise<boolean> {
  return sys.begin(async (sql) => {
    const [u] = await sql`select mfa_secret_enc, mfa_last_step, recovery_hashes from users where id = ${userId} for update`;
    const c = code.replace(/[\s-]/g, "").toLowerCase();
    if (/^\d{6}$/.test(c)) {
      const step = verifyTotp(decrypt(u.mfa_secret_enc), c, u.mfa_last_step);
      if (step === null) return false;
      await sql`update users set mfa_last_step = ${step} where id = ${userId}`;
      return true;
    }
    const h = sha256(c);
    if (!u.recovery_hashes.includes(h)) return false;
    await sql`update users set recovery_hashes = array_remove(recovery_hashes, ${h}) where id = ${userId}`;
    return true;
  });
}
export async function beginMfa(v: Viewer) {
  if (v.mfaEnabled) throw bad("Two-step login is already on.");
  const secret = newTotpSecret();
  await sys`update users set mfa_secret_enc = ${encrypt(secret)} where id = ${v.userId} and mfa_enabled_at is null`;
  return { secret, uri: `otpauth://totp/ContentFellow:${encodeURIComponent(v.email)}?secret=${secret}&issuer=ContentFellow` };
}
export async function enableMfa(v: Viewer, code: string) {
  const [u] = await sys`select mfa_secret_enc, mfa_enabled_at from users where id = ${v.userId}`;
  if (!u.mfa_secret_enc || u.mfa_enabled_at) throw bad("Start two-step setup again.");
  const step = verifyTotp(decrypt(u.mfa_secret_enc), code, null);
  if (step === null) throw bad("That code is not right. Check the time on your phone and try again.", "bad_code");
  const recovery = Array.from({ length: 10 }, () => randomToken(8).toLowerCase().replace(/[^a-z0-9]/g, "x").slice(0, 10));
  await sys`update users set mfa_enabled_at = now(), mfa_last_step = ${step}, recovery_hashes = ${recovery.map((r) => sha256(r))} where id = ${v.userId}`;
  await sys`update sessions set mfa_at = now(), stepup_at = now() where id = ${v.sessionId}`;
  await sys`update sessions set revoked_at = now() where user_id = ${v.userId} and id <> ${v.sessionId} and revoked_at is null`;
  await audit("user", v.userId, "mfa.enabled", v.userId);
  return recovery;
}
/** Re-authentication before money, security or data-export actions. Lasts 10 minutes. */
export async function stepUp(v: Viewer, secret: string) {
  const [u] = await sys`select password_hash, mfa_enabled_at from users where id = ${v.userId}`;
  const ok = u.mfa_enabled_at ? await consumeMfa(v.userId, secret) : await verify(u.password_hash, secret);
  if (!ok) { await securityEvent("stepup_failed", v.userId, null); throw new AppError(401, "bad_code", u.mfa_enabled_at ? "That code is not right." : "That password is not right."); }
  await sys`update sessions set stepup_at = now(), mfa_at = case when ${!!u.mfa_enabled_at} then now() else mfa_at end where id = ${v.sessionId}`;
}
export function requireStepUp(v: Viewer) {
  if (!v.stepupAt || Date.now() - v.stepupAt.getTime() > 600_000) throw new AppError(403, "stepup_required", v.mfaEnabled ? "Enter a code from your authenticator app to continue." : "Enter your password to continue.", { method: v.mfaEnabled ? "code" : "password" });
}

export async function verifyEmail(token: string) {
  const [t] = await sys`update auth_tokens set used_at = now() where token_hash = ${sha256(token)} and purpose = 'verify_email' and used_at is null and expires_at > now() returning user_id`;
  if (!t) throw bad("This link has expired or was already used. Ask for a new one from your account settings.", "bad_token");
  await sys`update users set email_verified_at = coalesce(email_verified_at, now()) where id = ${t.user_id}`;
}
export async function resendVerification(v: Viewer) { if (!v.emailVerified) await sendToken(v.userId, v.email, "verify_email"); }
export async function forgotPassword(email: string) {
  const [u] = await sys`select id, email from users where email = ${email} and status = 'active'`;
  if (u) await sendToken(u.id, u.email, "reset_password");
}
export async function resetPassword(token: string, password: string) {
  await sys.begin(async (sql) => {
    const [t] = await sql`select t.user_id, u.email from auth_tokens t join users u on u.id = t.user_id where t.token_hash = ${sha256(token)} and t.purpose = 'reset_password' and t.used_at is null and t.expires_at > now() for update of t`;
    if (!t) throw bad("This link has expired or was already used. Ask for a new one.", "bad_token");
    checkPassword(password, t.email);
    await sql`update auth_tokens set used_at = now() where token_hash = ${sha256(token)}`;
    await sql`update users set password_hash = ${await hashPassword(password)}, failed_logins = 0, locked_until = null, email_verified_at = coalesce(email_verified_at, now()) where id = ${t.user_id}`;
    await sql`update sessions set revoked_at = now() where user_id = ${t.user_id} and revoked_at is null`; // sign out everywhere
    await audit("user", t.user_id, "password.reset", t.user_id, {}, sql);
  });
}
export const logout = (v: Viewer) => sys`update sessions set revoked_at = now() where id = ${v.sessionId}`;

// ---- Staff permissions ----
const PERMS: Record<string, string[]> = {
  owner: ["*"],
  finance: ["finance.read", "finance.propose", "finance.decide", "users.read", "metrics.read"],
  support: ["users.read", "support", "metrics.read", "finance.propose", "disputes.read"],
  moderator: ["moderate", "users.read", "metrics.read", "content"],
};
export const can = (v: Viewer | null, perm: string) => !!v?.staffRole && v.mfaEnabled && v.mfaPassed && (PERMS[v.staffRole].includes("*") || PERMS[v.staffRole].includes(perm));
