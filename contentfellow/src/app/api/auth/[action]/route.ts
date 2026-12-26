import { z } from "zod";
import { api, setSessionCookie } from "@/lib/http";
import { cookies } from "next/headers";
import { rateLimit } from "@/lib/ratelimit";
import { sha256 } from "@/lib/crypto";
import { beginMfa, enableMfa, forgotPassword, homeFor, login, logout, register, resendVerification, resetPassword, SESSION_COOKIE, stepUp, verifyEmail } from "@/lib/auth";
import { AppError, bad, notFound } from "@/lib/errors";
import { sys } from "@/lib/db";
const email = z.email("Enter a valid email address.").max(200).transform((s) => s.trim().toLowerCase());
const B = {
  register: z.object({ email, password: z.string().max(300), name: z.string().trim().min(2, "Enter your name.").max(80), kind: z.enum(["brand", "agency", "creator", "network"]), orgName: z.string().trim().min(2, "Enter a business or creator name.").max(80), countryCode: z.string().length(2, "Choose your country."), placeId: z.number().int().nullish(), creatorType: z.string().max(30).optional(), adult: z.literal(true, { error: "You must be 18 or over to have an account." }), terms: z.literal(true, { error: "Please accept the terms." }), marketing: z.boolean().default(false) }),
  login: z.object({ email, password: z.string().max(300), code: z.string().max(20).optional() }), forgot: z.object({ email }), reset: z.object({ token: z.string().max(100), password: z.string().max(300) }),
  verify: z.object({ token: z.string().max(100) }), code: z.object({ code: z.string().max(300) }),
};
export const POST = api({ auth: "guest", limit: [20, 60] }, async ({ params: { action }, req, v, ip, ua }) => {
  const raw = await req.json().catch(() => ({}));
  const need = () => v ?? (() => { throw new AppError(401, "login_required", "Please log in first."); })();
  switch (action) {
    case "register": {
      await rateLimit(`register:${ip}`, 10, 3600);
      const b = B.register.parse(raw);
      if (!(await sys`select 1 from countries where code = ${b.countryCode}`).length) throw bad("Choose your country.");
      const t = await register(b, ua, ip);
      if (t) await setSessionCookie(t);
      return { next: t ? (b.kind === "creator" || b.kind === "network" ? "/creator?welcome=1" : "/brand?welcome=1") : "/login?check=1" };
    }
    case "login": {
      const b = B.login.parse(raw);
      await rateLimit(`login:${sha256(b.email)}`, 12, 900);
      const r = await login(b.email, b.password, b.code, ua, ip);
      if ("mfa" in r) return { mfa: true };
      await setSessionCookie(r.token);
      return { next: r.next };
    }
    case "logout": if (v) await logout(v); (await cookies()).delete(SESSION_COOKIE); return { next: "/" };
    case "verify": await verifyEmail(B.verify.parse(raw).token); return { next: v ? homeFor(v) : "/login" };
    case "resend": await rateLimit(`resend:${need().userId}`, 3, 3600); return resendVerification(need());
    case "forgot": await rateLimit(`forgot:${ip}`, 5, 3600); return forgotPassword(B.forgot.parse(raw).email).then(() => ({ ok: true }));
    case "reset": { const b = B.reset.parse(raw); await resetPassword(b.token, b.password); return { next: "/login?reset=1" }; }
    case "mfa-begin": return beginMfa(need());
    case "mfa-enable": return { recovery: await enableMfa(need(), B.code.parse(raw).code) };
    case "stepup": await rateLimit(`stepup:${need().userId}`, 8, 900); return stepUp(need(), B.code.parse(raw).code).then(() => ({ ok: true }));
    case "sessions-end": await sys`update sessions set revoked_at = now() where user_id = ${need().userId} and id <> ${need().sessionId} and revoked_at is null`; return { ok: true };
    default: throw notFound();
  }
});
