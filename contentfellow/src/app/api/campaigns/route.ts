import { api } from "@/lib/http";
import { isBrand } from "@/lib/auth";
import { campaignSchema, listingSchema, saveCampaign, searchCampaigns } from "@/lib/campaigns";
export const GET = api({ auth: "guest", query: listingSchema, limit: [90, 60] }, ({ q, v }) => searchCampaigns(q, v ? { userId: v.userId, orgId: v.org?.id } : null, v && !isBrand(v.org) ? v.org?.creatorId ?? null : null));
export const POST = api({ auth: "brand", body: campaignSchema, limit: [20, 3600] }, ({ body, v }) => saveCampaign({ userId: v.userId, orgId: v.org.id }, body));
