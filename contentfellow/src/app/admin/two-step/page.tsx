import { redirect } from "next/navigation";
import Link from "next/link";
import { needUser } from "@/lib/session";
import { MfaSetup } from "@/components/account";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Two-step login" };
export default async function Page() { const v = await needUser("/admin"); if (!v.staffRole) redirect("/"); if (v.mfaEnabled && v.mfaPassed) redirect("/admin"); return <div className="max-w-xl"><PageHead title="Two-step login is required">Admin Studio stays locked until you add a second step to your login.</PageHead>{v.mfaEnabled ? <Link className="btn-primary" href="/login?next=/admin">Log in again with your code</Link> : <MfaSetup />}</div>; }
