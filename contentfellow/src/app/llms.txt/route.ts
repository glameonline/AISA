import { env, isDemo } from "@/lib/env";
import { sys } from "@/lib/db";
/** Experimental. Search engines have not confirmed that they use this file. */
export async function GET() {
  const g = await sys`select slug, title, description from content_pages where section = 'guide' and published order by title`;
  return new Response(`# ContentFellow\n\n> A creator advertising marketplace that helps brands find and book creators by topic, audience, budget and location.\n${isDemo ? "\nThis is a demonstration site. Its businesses, creators and campaigns are fictional.\n" : ""}\n## Main pages\n- [Find creators](${env.APP_URL}/marketplace)\n- [Find sponsorships](${env.APP_URL}/sponsorships)\n- [Pricing](${env.APP_URL}/pricing)\n- [How it works](${env.APP_URL}/how-it-works)\n\n## Guides\n${g.map((x) => `- [${x.title}](${env.APP_URL}/guides/${x.slug}): ${x.description}`).join("\n")}\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
