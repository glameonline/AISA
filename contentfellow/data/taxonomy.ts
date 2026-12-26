// Seed taxonomy. After seeding, administrators edit it in Admin > Categories; the database copy is what the app reads.
export interface Niche { slug: string; label: string; parent?: string; keywords: string[]; related?: string[] }
export const NICHES: Niche[] = [
  { slug: "food", label: "Food & drink", keywords: ["food", "foodie", "restaurant", "eating", "takeaway", "dining", "eats"] },
  { slug: "burgers", label: "Burgers", parent: "food", keywords: ["burger", "burgers", "smash burger", "cheeseburger", "patty", "patties", "smashed"], related: ["fast-food", "street-food"] },
  { slug: "fast-food", label: "Fast food", parent: "food", keywords: ["fast food", "fast-food", "drive thru", "fried chicken", "chicken shop", "wings", "kebab", "fries"], related: ["burgers", "street-food", "pizza"] },
  { slug: "street-food", label: "Street food", parent: "food", keywords: ["street food", "food truck", "food market", "food stall"], related: ["burgers", "fast-food"] },
  { slug: "chinese-food", label: "Chinese food", parent: "food", keywords: ["chinese", "dim sum", "dumpling", "dumplings", "szechuan", "sichuan", "cantonese", "noodles", "wok"] },
  { slug: "pakistani-food", label: "Pakistani food", parent: "food", keywords: ["pakistani", "karahi", "nihari", "lahori", "seekh"], related: ["indian-food"] },
  { slug: "indian-food", label: "Indian food", parent: "food", keywords: ["indian", "curry", "biryani", "tandoori", "masala", "dosa"], related: ["pakistani-food"] },
  { slug: "italian-food", label: "Italian food", parent: "food", keywords: ["italian", "pasta", "trattoria", "risotto", "ristorante"], related: ["pizza"] },
  { slug: "pizza", label: "Pizza", parent: "food", keywords: ["pizza", "pizzeria", "neapolitan", "calzone"], related: ["italian-food", "fast-food"] },
  { slug: "desserts", label: "Desserts", parent: "food", keywords: ["dessert", "desserts", "cake", "cakes", "bakery", "ice cream", "gelato", "patisserie", "doughnut", "waffle"], related: ["coffee"] },
  { slug: "coffee", label: "Coffee & cafés", parent: "food", keywords: ["coffee", "cafe", "café", "latte", "barista", "espresso", "brunch"], related: ["desserts"] },
  { slug: "fine-dining", label: "Fine dining", parent: "food", keywords: ["fine dining", "michelin", "tasting menu", "sommelier", "chef's table"] },
  { slug: "vegan-food", label: "Vegan food", parent: "food", keywords: ["vegan", "plant based", "plant-based", "vegetarian"] },
  { slug: "beauty", label: "Beauty & skincare", keywords: ["beauty", "skincare", "makeup", "cosmetics", "salon", "hair", "nails", "barber", "spa"], related: ["fashion"] },
  { slug: "fashion", label: "Fashion", keywords: ["fashion", "outfit", "clothing", "streetwear", "style", "boutique", "sneakers", "jewellery"], related: ["beauty"] },
  { slug: "fitness", label: "Fitness & gyms", keywords: ["fitness", "gym", "workout", "yoga", "pilates", "personal trainer", "crossfit", "running"], related: ["health", "supplements"] },
  { slug: "supplements", label: "Supplements", parent: "health", keywords: ["supplement", "supplements", "protein powder", "creatine", "vitamins"], related: ["fitness"] },
  { slug: "health", label: "Health & wellbeing", keywords: ["health", "wellbeing", "wellness", "nutrition", "mental health", "clinic", "physio"], related: ["fitness"] },
  { slug: "dental", label: "Dental", parent: "health", keywords: ["dental", "dentist", "teeth", "orthodontist", "invisalign", "smile makeover"], related: ["beauty"] },
  { slug: "technology", label: "Technology", keywords: ["tech", "technology", "gadget", "gadgets", "smartphone", "laptop", "unboxing"], related: ["software", "gaming"] },
  { slug: "software", label: "Apps & software", parent: "technology", keywords: ["software", "saas", "ai tool", "ai tools", "productivity", "coding", "developer"], related: ["technology", "business"] },
  { slug: "gaming", label: "Gaming", keywords: ["gaming", "gamer", "esports", "playstation", "xbox", "nintendo", "minecraft", "let's play"], related: ["technology"] },
  { slug: "travel", label: "Travel & hotels", keywords: ["travel", "hotel", "holiday", "staycation", "city break", "airbnb", "tourism", "hostel"], related: ["lifestyle"] },
  { slug: "lifestyle", label: "Lifestyle", keywords: ["lifestyle", "vlog", "daily life", "day in the life"], related: ["travel", "fashion", "home"] },
  { slug: "home", label: "Home & DIY", keywords: ["interior", "interiors", "diy", "home decor", "renovation", "furniture", "garden", "plumber", "builder"], related: ["lifestyle"] },
  { slug: "family", label: "Family & parenting", keywords: ["parenting", "family", "kids", "mum", "toddler", "baby"], related: ["lifestyle"] },
  { slug: "education", label: "Education", keywords: ["education", "learning", "study", "tutor", "language learning", "history", "science explained"], related: ["business"] },
  { slug: "business", label: "Business & finance", keywords: ["finance", "investing", "entrepreneur", "small business", "marketing", "money", "accounting"], related: ["software", "education"] },
  { slug: "automotive", label: "Cars & motoring", keywords: ["car", "cars", "automotive", "motorbike", "garage", "detailing", "ev review"] },
  { slug: "pets", label: "Pets", keywords: ["pet", "pets", "dog", "dogs", "cat", "puppy", "groomer"] },
  { slug: "music", label: "Music & events", keywords: ["music", "dj", "festival", "gig", "concert", "nightlife"], related: ["lifestyle"] },
];
export const INDUSTRIES: { slug: string; label: string; keywords: string[]; niches: string[] }[] = [
  { slug: "restaurants", label: "Restaurants & takeaways", keywords: ["restaurant", "takeaway", "diner", "grill", "bistro", "eatery", "fast_food", "food"], niches: ["food"] },
  { slug: "cafes", label: "Cafés & bakeries", keywords: ["cafe", "café", "coffee", "bakery", "tearoom"], niches: ["coffee", "desserts"] },
  { slug: "beauty-salons", label: "Beauty & hair", keywords: ["salon", "beauty", "barber", "hairdresser", "nails", "spa"], niches: ["beauty"] },
  { slug: "gyms", label: "Gyms & fitness", keywords: ["gym", "fitness", "yoga", "pilates", "sports_centre"], niches: ["fitness"] },
  { slug: "dental-clinics", label: "Dental clinics", keywords: ["dentist", "dental", "orthodontist"], niches: ["dental", "health", "beauty"] },
  { slug: "retail", label: "Shops & online stores", keywords: ["shop", "store", "boutique", "clothes", "ecommerce", "online store"], niches: ["fashion", "lifestyle"] },
  { slug: "hotels", label: "Hotels & travel", keywords: ["hotel", "hostel", "guest_house", "travel", "b&b"], niches: ["travel"] },
  { slug: "software", label: "Apps & software", keywords: ["software", "app", "saas", "ai"], niches: ["software", "technology"] },
  { slug: "automotive", label: "Cars & garages", keywords: ["garage", "car", "dealership", "car_repair"], niches: ["automotive"] },
  { slug: "professional-services", label: "Professional services", keywords: ["accountant", "solicitor", "lawyer", "estate agent", "consultant"], niches: ["business"] },
];
export const CREATOR_TYPES: [string, string][] = [
  ["influencer", "Influencer"], ["youtuber", "YouTuber"], ["faceless", "Faceless YouTube channel"], ["ugc", "UGC creator"], ["podcaster", "Podcaster"],
  ["newsletter", "Newsletter publisher"], ["streamer", "Streamer"], ["local", "Local creator"], ["celebrity", "Celebrity creator"], ["blogger", "Blogger"],
  ["media", "Media company"], ["network", "Multi-channel network"],
];
export const TIERS: [string, string, number, number | null][] = [
  ["emerging", "Emerging", 0, 999], ["nano", "Nano", 1_000, 9_999], ["micro", "Micro", 10_000, 99_999],
  ["mid", "Mid-tier", 100_000, 499_999], ["macro", "Macro", 500_000, 999_999], ["mega", "Mega", 1_000_000, null],
];
export const PLANS = [
  ["brand_free", "brand", "Free", 0, 500, "Search, message and book. Pay a fee only when you book."],
  ["brand_pro", "brand", "Pro", 9900, 300, "A lower booking fee for brands that book every month."],
  ["brand_business", "brand", "Business", 29900, 0, "No booking fee, for teams and agencies running many campaigns."],
  ["creator_free", "creator", "Free", 0, null, "Profile, media kit, packages and applications."],
  ["creator_pro", "creator", "Creator Pro", 1900, null, "Extra media-kit options and deeper analytics."],
] as const;
export const DEFAULT_SETTINGS = {
  fees: { creator_marketplace_bps: 1500, creator_originated_bps: 300, featured_listing_minor: 1900 },
  matching: { content: 35, audience: 25, budget: 15, performance: 10, geography: 10, reliability: 5 },
  indexing: { min_listings: 3 },
  retention: { sessions_days: 30, audit_months: 24, outbox_days: 90, unclaimed_import_months: 12 },
  restricted: ["gambling", "tobacco", "vape", "weapons", "adult content", "payday loan", "crypto giveaway"],
};
export const FLAGS: [string, boolean, string][] = [
  ["smart_search", true, "Suggest stronger matches just outside the chosen radius"],
  ["campaign_planner", true, "AI-assisted campaign planner"],
  ["instant_booking", true, "Let creators offer fixed-price packages for instant booking"],
  ["paid_plans", false, "Offer paid subscriptions. Off: contentfellow.com currently promises commission only, no subscription"],
  ["featured_listings", false, "Paid featured creator listings"],
];
