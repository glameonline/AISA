import { plans } from "@/lib/config";
import { money } from "@/lib/money";
/** Only shown when the paid_plans feature is switched on. */
export async function PlanCards() { const p = await plans(); return <><h2 className="mt-10 mb-3">Plans for regular users</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{p.map((x) => <section key={x.id} className="card p-5"><h3>{x.id.startsWith("brand") ? "Brand" : "Creator"} {x.name}</h3><p className="mt-1 text-2xl font-bold">{x.monthly_minor ? money(x.monthly_minor) : "Free"}{x.monthly_minor > 0 && <span className="text-sm font-normal text-muted"> a month</span>}</p>{x.booking_fee_bps != null && <p className="mt-1">{x.booking_fee_bps / 100}% booking fee</p>}<p className="mt-2 text-sm text-muted">{x.description}</p></section>)}</div></>; }
