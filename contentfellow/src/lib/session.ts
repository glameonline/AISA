import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can, isBrand, isCreator, SESSION_COOKIE, viewerFromToken, type Viewer } from "./auth";

export const getViewer = cache(async () => viewerFromToken((await cookies()).get(SESSION_COOKIE)?.value));
const go = (path: string) => redirect(`/login?next=${encodeURIComponent(path)}`);
export async function needUser(path: string): Promise<Viewer> { return (await getViewer()) ?? go(path); }
export async function needBrand(path: string) { const v = await needUser(path); if (!isBrand(v.org)) redirect(v.orgs.some(isBrand) ? "/switch?to=brand" : "/switch?add=brand"); return v as Viewer & { org: NonNullable<Viewer["org"]> }; }
export async function needCreator(path: string) { const v = await needUser(path); if (!isCreator(v.org) || !v.org?.creatorId) redirect(v.orgs.some(isCreator) ? "/switch?to=creator" : "/switch?add=creator"); return v as Viewer & { org: NonNullable<Viewer["org"]> & { creatorId: string } }; }
/** Staff pages: right role and two-step login completed in this session. */
export async function needStaff(perm: string, path = "/admin") {
  const v = await needUser(path);
  if (!v.staffRole) redirect("/");
  if (!v.mfaEnabled || !v.mfaPassed) redirect("/admin/two-step");
  if (!can(v, perm)) redirect("/admin?denied=1");
  return v;
}
