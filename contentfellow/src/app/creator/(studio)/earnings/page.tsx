import { needCreator } from "@/lib/session";
import { asUser } from "@/lib/db";
import { money } from "@/lib/money";
import { paymentsNote, paymentsOpen } from "@/lib/payments";
import { PaymentsTable } from "@/components/payments-table";
import { ActionButton } from "@/components/client";
import { Notice, PageHead, Stat } from "@/components/ui";
export const metadata = { title: "Earnings" };
export default async function Page() {
  const v = await needCreator("/creator/earnings"), who = { userId: v.userId, orgId: v.org.id }, [[o], up, paid] = await Promise.all([asUser(who, (sql) => sql`select payout_ready from orgs where id = ${v.org.id}`), asUser(who, (sql) => sql`select f.currency, sum(f.creator_net_minor)::bigint as n from bookings b join fee_snapshots f on f.id = b.fee_id where b.creator_id = ${v.org.creatorId} and (b.state in ('in_production','submitted','revision_requested','approved','published') or (b.state = 'completed' and not exists (select 1 from payments p where p.booking_id = b.id and p.kind = 'payout' and p.status = 'succeeded'))) group by 1`), asUser(who, (sql) => sql`select currency, sum(amount_minor)::bigint as n from payments where org_id = ${v.org.id} and kind = 'payout' and status = 'succeeded' group by 1`)]), sum = (r: readonly Record<string, unknown>[]) => (r.length ? r.map((x) => money(Number(x.n), x.currency as string)).join(" + ") : "£0"), n = paymentsNote();
  return <><PageHead title="Earnings" action={paymentsOpen && <ActionButton to="/api/payouts" body={{}} go className={o.payout_ready ? "btn-plain" : "btn-primary"}>{o.payout_ready ? "Update payout details" : "Set up payouts"}</ActionButton>}>Amounts are after our commission.</PageHead>{paymentsOpen && !o.payout_ready && <div className="mb-4"><Notice tone="warn">Set up payouts so we can pay you. Your bank details go to the payment provider, not to us.</Notice></div>}{n && <div className="mb-4"><Notice>{n}</Notice></div>}
    <div className="grid grid-cols-2 gap-3 lg:max-w-xl"><Stat label="Paid out" value={sum(paid)} /><Stat label="On the way" value={sum(up)} note="Paid by brands, not sent to you yet" /></div><div className="mt-8"><PaymentsTable v={v} /></div></>;
}
