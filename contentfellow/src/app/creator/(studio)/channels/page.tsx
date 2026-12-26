import { needCreator } from "@/lib/session";
import { myChannels, myCreator } from "@/lib/creator-data";
import { countryList } from "@/lib/ui-data";
import { asUser } from "@/lib/db";
import { compact, PLATFORM_LABEL } from "@/lib/units";
import { AudienceForm, ChannelForm, ContentForm } from "@/components/creator-forms";
import { PlatformIcon } from "@/components/platform";
import { ActionButton } from "@/components/client";
import { Empty, PageHead, Section } from "@/components/ui";
export const metadata = { title: "My channels" };
export default async function Page() {
  const v = await needCreator("/creator/channels"), [ch, me, countries, content] = await Promise.all([myChannels(v), myCreator(v), countryList(), asUser({ userId: v.userId, orgId: v.org.id }, (sql) => sql`select i.id, i.title, i.views from content_items i join channels c on c.id = i.channel_id where c.creator_id = ${v.org.creatorId} order by i.published_at desc nulls last limit 12`)]);
  return <><PageHead title="My channels" action={<ChannelForm />}>Add every channel you want brands to see, more than one per platform if you like.</PageHead>
    {ch.length ? <ul className="grid gap-3 lg:grid-cols-2">{ch.map((c) => <li key={c.id} className="card p-4"><div className="flex items-center gap-3"><PlatformIcon p={c.platform} size={22} /><div className="min-w-0"><p className="truncate font-semibold">{c.handle}</p><p className="text-sm text-muted">{PLATFORM_LABEL[c.platform]} · {c.followers == null ? "followers not given" : `${compact(c.followers)} followers`}{c.avgViews != null && ` · ${compact(c.avgViews)} avg views`}</p></div></div><p className="mt-2 text-sm text-muted">{c.verified ? "Verified by the platform" : "Reported by you"}</p><div className="mt-3 flex gap-2"><ChannelForm c={c} /><ActionButton to="/api/creator" body={{ action: "remove-channel", id: c.id }} className="btn-quiet btn-sm" confirm="Brands will no longer see this channel.">Remove</ActionButton></div></li>)}</ul> : <Empty title="No channels yet">Add your first channel so brands know where you post.</Empty>}
    <Section title="Your audience"><AudienceForm countries={countries} d={me.audience?.countries ?? {}} /></Section>
    {!!ch.length && <Section title="Your best work">{!!content.length && <ul className="mb-4 space-y-1">{content.map((c) => <li key={c.id}>{c.title}{c.views != null && <span className="text-muted"> · {compact(Number(c.views))} views</span>}</li>)}</ul>}<ContentForm channels={ch} /></Section>}</>;
}
