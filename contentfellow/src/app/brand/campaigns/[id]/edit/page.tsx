import { notFound } from "next/navigation";
import { needBrand } from "@/lib/session";
import { asUser } from "@/lib/db";
import { campaignFormData } from "@/lib/campaign-draft";
import { CampaignForm } from "@/components/campaign-form";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Edit campaign" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, v = await needBrand(`/brand/campaigns/${id}/edit`); if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [c] = await asUser({ userId: v.userId, orgId: v.org.id }, (sql) => sql`select c.*, p.name as place from campaigns c left join places p on p.id = c.place_id where c.id = ${id} and c.org_id = ${v.org.id}`); if (!c) notFound();
  const m = (n: number) => String(n / 100);
  return <><PageHead title="Edit campaign">Changes are checked again before creators see them.</PageHead><CampaignForm {...await campaignFormData(v)} initial={{ id, title: c.title, summary: c.summary, product: c.product, objective: c.objective, businessId: c.business_id ?? "", niches: c.niches, mode: c.mode, visibility: c.visibility, pricing: c.pricing, recurring: c.recurring, platforms: c.platforms, formats: c.formats, deliverables: c.deliverables, usageRights: c.usage_rights, exclusivity: c.exclusivity, targetCountries: c.target_countries, targetAudience: c.target_audience, currency: c.currency, total: m(c.total_budget_minor), min: m(c.pay_min_minor), max: m(c.pay_max_minor), wanted: String(c.creators_wanted), deadline: c.deadline ? new Date(c.deadline).toISOString().slice(0, 10) : "", placeId: c.place_id == null ? null : Number(c.place_id), placeLabel: c.place ?? "" }} /></>;
}
