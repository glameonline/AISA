import Link from "next/link";
import { needUser } from "@/lib/session";
import { sys } from "@/lib/db";
import { Notice, PageHead, Section, timeText } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { AcceptInvite, MfaSetup, Prefs, PrivacyTools, TeamTools } from "@/components/account";
export const metadata = { title: "Account and security" };
export default async function Page({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams, v = await needUser(`/account${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`);
  const [sessions, prefs, members] = await Promise.all([sys`select id, user_agent, last_seen_at from sessions where user_id = ${v.userId} and revoked_at is null and expires_at > now() order by last_seen_at desc limit 10`, sys`select category, in_app, email from notification_prefs where user_id = ${v.userId}`, v.org ? sys`select u.id, u.name, m.role from org_members m join users u on u.id = m.user_id where m.org_id = ${v.org.id} order by m.created_at` : []]);
  return <div className="max-w-3xl"><PageHead title="Account and security">{v.email}</PageHead>
    {invite && <div className="card mb-6 p-5"><p className="mb-3">You have been invited to join a team.</p><AcceptInvite token={invite} /></div>}
    {!v.emailVerified && <Notice tone="warn">Confirm your email to send messages and offers. <ActionButton to="/api/auth/resend" body={{}} ok="Sent. Check your inbox.">Send the link again</ActionButton></Notice>}
    <Section title="Two-step login">{v.mfaEnabled ? <p>On. You need your authenticator app to log in.</p> : <><p className="mb-3 max-w-[60ch] text-muted">Adds a code from your phone when you log in. We recommend it for anyone who receives money.</p><MfaSetup /></>}</Section>
    <Section title="Password"><Link className="btn-plain" href="/forgot">Change password</Link></Section>
    <Section title="Where you are logged in"><ul className="mb-3 space-y-1 text-[0.95rem]">{sessions.map((s) => <li key={s.id}>{(s.user_agent ?? "Unknown device").slice(0, 70)} <span className="text-muted">{s.id === v.sessionId ? "this device" : timeText(s.last_seen_at)}</span></li>)}</ul><ActionButton to="/api/auth/sessions-end" body={{}} ok="Logged out everywhere else.">Log out other devices</ActionButton></Section>
    {v.org && <Section title={`Team for ${v.org.name}`}>{v.org.role === "owner" ? <TeamTools members={members as never} me={v.userId} /> : <p className="text-muted">Only the owner can change the team.</p>}</Section>}
    <Section title="Notifications"><Prefs initial={Object.fromEntries(prefs.map((p) => [p.category, { in_app: p.in_app, email: p.email }]))} /></Section>
    <Section title="Your data"><PrivacyTools /></Section></div>;
}
