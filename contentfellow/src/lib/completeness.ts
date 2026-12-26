import { sys } from "./db";
/** What a creator still needs before their profile can go live. */
export async function completeness(creatorId: string) {
  const [c] = await sys`select c.bio, c.place_id, c.audience, c.avatar_upload_id, (select count(*)::int from channels where creator_id = c.id) as channels, (select count(*)::int from packages where creator_id = c.id and active) as packages, (select count(*)::int from creator_niches where creator_id = c.id) as niches from creators c where c.id = ${creatorId}`;
  const steps = [
    { label: "Add a short bio", done: c.bio.length >= 20, need: true, href: "/creator/settings" }, { label: "Choose your town or city", done: !!c.place_id, need: true, href: "/creator/settings" }, { label: "Pick your topics", done: c.niches > 0, need: true, href: "/creator/settings" },
    { label: "Add a channel", done: c.channels > 0, need: true, href: "/creator/channels" }, { label: "Create a package", done: c.packages > 0, need: true, href: "/creator/packages" }, { label: "Add your audience", done: Object.keys(c.audience?.countries ?? {}).length > 0, need: false, href: "/creator/channels" }, { label: "Add a photo", done: !!c.avatar_upload_id, need: false, href: "/creator/settings" },
  ];
  return { steps, percent: Math.round((100 * steps.filter((s) => s.done).length) / steps.length), missing: steps.filter((s) => s.need && !s.done).map((s) => s.label.toLowerCase()) };
}
