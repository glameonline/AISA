import Link from "next/link";
import { needCreator } from "@/lib/session";
import { asUser } from "@/lib/db";
import { myCreator } from "@/lib/creator-data";
import { categories } from "@/lib/config";
import { topicList } from "@/lib/ui-data";
import { AwayForm, PrivacyForm, ProfileForm } from "@/components/creator-forms";
import { ActionButton } from "@/components/client";
import { dateText, PageHead, Section } from "@/components/ui";
export const metadata = { title: "Settings" };
const LANGS = ["en", "es", "fr", "de", "it", "pt", "nl", "pl", "sv", "da", "no", "fi", "ro", "hu", "cs", "el", "tr", "ru", "uk", "ar", "he", "fa", "ur", "hi", "bn", "pa", "ta", "te", "mr", "gu", "zh", "ja", "ko", "th", "vi", "id", "ms", "tl", "sw", "yo", "ig", "ha", "am", "zu", "af", "cy", "ga"];
export default async function Page() {
  const v = await needCreator("/creator/settings"), who = { userId: v.userId, orgId: v.org.id }, id = v.org.creatorId, names = new Intl.DisplayNames(["en"], { type: "language" });
  const [me, topics, cats, ni, away] = await Promise.all([myCreator(v), topicList(), categories(), asUser(who, (sql) => sql`select niche from creator_niches where creator_id = ${id} order by is_primary desc, confidence desc`), asUser(who, (sql) => sql`select to_char(starts,'YYYY-MM-DD') as starts, to_char(ends,'YYYY-MM-DD') as ends from unavailable_dates where creator_id = ${id} and ends >= current_date order by starts`)]);
  return <><PageHead title="Settings" />
    <Section title="Profile"><ProfileForm topics={topics} types={cats.filter((c) => c.kind === "creator_type").map((c) => ({ slug: c.slug, label: c.label }))} languages={LANGS.map((l) => [l, names.of(l) ?? l] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]))} d={{ displayName: me.display_name, headline: me.headline, bio: me.bio, creatorType: me.creator_type, placeId: me.place_id == null ? null : Number(me.place_id), place: me.place ?? "", travelMiles: Math.round(me.travel_radius_km / 1.609344), onsiteOk: me.onsite_ok, remoteOk: me.remote_ok, languages: me.languages, niches: ni.map((n) => n.niche) }} /></Section>
    <Section title="Time away"><AwayForm dates={away.map((a) => ({ starts: a.starts, ends: a.ends, label: `${dateText(a.starts)} to ${dateText(a.ends)}` }))} /></Section>
    <Section title="Your page and privacy"><PrivacyForm d={{ slug: me.slug, namePublic: me.name_public, linksPublic: me.links_public }} /></Section>
    <Section title="Verification"><p className="mb-3 max-w-[60ch] text-muted">{me.verification === "verified" ? "You are verified." : me.verification === "pending" ? "We are checking your account." : "A blue tick shows brands that we checked you run your channels. We will message you with one simple step."}</p>{["unverified", "rejected"].includes(me.verification) && <ActionButton to="/api/creator" body={{ action: "verify" }} className="btn-plain" ok="Requested.">Ask to be verified</ActionButton>}</Section>
    <Section title="Account"><Link className="btn-plain" href="/account">Login, team, notifications and your data</Link></Section></>;
}
