export const MILE = 1609.344;
export const RADII_MILES = [1, 5, 10, 15, 25, 50, 100, 250];
export const compact = (n: number) => new Intl.NumberFormat("en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(n);
export const PLATFORMS = ["youtube", "instagram", "tiktok", "facebook", "twitch", "linkedin", "x", "snapchat", "pinterest", "spotify", "podcast", "newsletter", "website"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABEL: Record<Platform, string> = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", twitch: "Twitch", linkedin: "LinkedIn", x: "X", snapchat: "Snapchat", pinterest: "Pinterest", spotify: "Spotify", podcast: "Podcast", newsletter: "Newsletter", website: "Website" };
export const FORMATS: Record<string, { label: string; platform?: Platform }> = {
  youtube_integration: { label: "YouTube video integration", platform: "youtube" }, youtube_dedicated: { label: "Dedicated YouTube video", platform: "youtube" },
  youtube_short: { label: "YouTube Short", platform: "youtube" }, instagram_reel: { label: "Instagram Reel", platform: "instagram" },
  instagram_story: { label: "Instagram Story", platform: "instagram" }, instagram_post: { label: "Instagram post", platform: "instagram" },
  tiktok_video: { label: "TikTok video", platform: "tiktok" }, podcast_read: { label: "Podcast sponsorship", platform: "podcast" },
  newsletter_slot: { label: "Newsletter placement", platform: "newsletter" }, ugc_video: { label: "UGC video" }, product_photos: { label: "Product photography" },
  local_visit: { label: "Local business visit" }, custom: { label: "Custom service" },
};
