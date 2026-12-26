import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z, type ZodType } from "zod";
import { can, isBrand, isCreator, requireStepUp, SESSION_COOKIE, viewerFromToken, type OrgRef, type Viewer } from "./auth";
import { ipHash } from "./crypto";
import { env } from "./env";
import { AppError, bad, forbidden } from "./errors";
import { rateLimit } from "./ratelimit";
import { securityEvent } from "./audit";

const ORIGIN = new URL(env.APP_URL).origin;
type Auth = "guest" | "user" | "brand" | "creator" | "staff";
type V<A extends Auth> = A extends "guest" ? Viewer | null : A extends "user" ? Viewer : A extends "creator" ? Viewer & { org: OrgRef & { creatorId: string } } : A extends "brand" ? Viewer & { org: OrgRef } : Viewer;
interface Opts<A extends Auth, B extends ZodType, P extends string> {
  auth: A; perm?: P; body?: B; query?: ZodType; limit?: [number, number]; stepup?: boolean; verified?: boolean; maxBytes?: number;
}
export interface Ctx<A extends Auth, B, Q> { v: V<A>; body: B; q: Q; params: Record<string, string>; ip: string; ua: string; req: Request }

export function clientIp(req: Request) {
  const h = env.TRUST_PROXY_HEADER ? req.headers.get(env.TRUST_PROXY_HEADER) : req.headers.get("x-forwarded-for");
  return (h ?? "unknown").split(",").at(-1)!.trim();
}
export function errorResponse(e: unknown) {
  if (e instanceof AppError) return NextResponse.json({ error: { code: e.code, message: e.message, ...e.extra } }, { status: e.status });
  if (e instanceof z.ZodError) {
    const i = e.issues[0];
    return NextResponse.json({ error: { code: "invalid", message: i?.message ?? "Some details are missing or not valid.", field: i?.path.join(".") } }, { status: 400 });
  }
  console.error("[api]", e instanceof Error ? e.stack : e);
  return NextResponse.json({ error: { code: "server_error", message: "Something went wrong on our side. Please try again." } }, { status: 500 });
}
async function readBody(req: Request, max: number) {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new AppError(413, "too_large", "That is too large to send.");
  const text = await req.text();
  if (Buffer.byteLength(text) > max) throw new AppError(413, "too_large", "That is too large to send.");
  try { return text ? JSON.parse(text) : {}; } catch { throw bad("The request was not valid JSON."); }
}

/** Every JSON endpoint goes through here: origin check, sign-in, role, rate limit, validation, error format. */
export function api<A extends Auth, B extends ZodType = ZodType<undefined>, Q = Record<string, string>>(
  o: Opts<A, B, string> & { query?: ZodType<Q> },
  fn: (c: Ctx<A, z.output<B>, Q>) => Promise<unknown>,
) {
  return async (req: Request, extra: { params: Promise<any> }) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      const url = new URL(req.url), write = req.method !== "GET", ip = ipHash(clientIp(req));
      if (write && req.headers.get("origin") !== ORIGIN) throw forbidden("This request came from another site and was blocked.");
      const v = await viewerFromToken((await cookies()).get(SESSION_COOKIE)?.value);
      if (o.auth !== "guest" && !v) throw new AppError(401, "login_required", "Please log in or create a free account to continue.");
      if (o.auth === "brand" && !isBrand(v!.org)) throw forbidden("Switch to a brand account to do this.");
      if (o.auth === "creator" && !(isCreator(v!.org) && v!.org?.creatorId)) throw forbidden("Switch to a creator account to do this.");
      if (o.auth === "staff" && !can(v, o.perm ?? "*")) { await securityEvent("staff_denied", v!.userId, ip, { path: url.pathname }); throw forbidden(); }
      if (o.verified && !v?.emailVerified) throw new AppError(403, "email_unverified", "Confirm your email address first. We sent you a link when you registered.");
      if (o.stepup) requireStepUp(v!);
      const [max, win] = o.limit ?? (write ? [60, 60] : [240, 60]);
      await rateLimit(`${req.method}:${url.pathname.replace(/[0-9a-f-]{36}/g, ":id")}:${v?.userId ?? ip}`, max, win);
      const body = o.body ? o.body.parse(await readBody(req, o.maxBytes ?? 100_000)) : undefined;
      const raw = Object.fromEntries(url.searchParams);
      const q = (o.query ? o.query.parse(raw) : raw) as Q;
      const out = await fn({ v: v as V<A>, body: body as z.output<B>, q, params: await extra.params, ip, ua: req.headers.get("user-agent") ?? "", req });
      const res = out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
      res.headers.set("cache-control", res.headers.get("cache-control") ?? "private, no-store");
      return res;
    } catch (e) { return errorResponse(e); }
  };
}
export async function setSessionCookie(token: string, staff = false) {
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: env.APP_URL.startsWith("https"), sameSite: "lax", path: "/", maxAge: staff ? 43_200 : 30 * 86_400 });
}
export const uuid = z.uuid();
