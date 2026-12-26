import { sys } from "./db";
import { env } from "./env";
/** The outbox is always written. A real provider sends only when it is configured. */
export async function sendEmail(p: { to: string; template: string; subject: string; body: string; link?: string | null }) {
  const text = `${p.body}\n${p.link ? `\n${env.APP_URL}${p.link}\n` : ""}\nContentFellow\nChange what we email you: ${env.APP_URL}/account`;
  const [m] = await sys`insert into email_outbox (to_email, template, subject, body, provider) values (${p.to}, ${p.template}, ${p.subject}, ${text}, ${env.EMAIL_PROVIDER}) returning id`;
  if (env.EMAIL_PROVIDER !== "resend") return;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(10_000), headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": m.id }, body: JSON.stringify({ from: env.EMAIL_FROM, to: [p.to], subject: p.subject, text }) });
  if (!r.ok) { await sys`delete from email_outbox where id = ${m.id}`; throw new Error(`email provider answered ${r.status}`); }
  await sys`update email_outbox set sent_at = now() where id = ${m.id}`;
}
