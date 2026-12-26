import { z } from "zod";

const bool = (d: "true" | "false") => z.enum(["true", "false"]).default(d).transform((v) => v === "true");
const opt = z.string().optional().transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.string().default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  MARKETING_URL: z.url().default("https://contentfellow.com"),
  // demo: shows fictional listings, everything is noindex, no live provider may be used for money.
  APP_MODE: z.enum(["demo", "live"]).default("demo"),
  APP_DATABASE_URL: z.string().default("postgres://cf_app:cf_app_dev@localhost:5432/contentfellow"),
  SYSTEM_DATABASE_URL: z.string().default("postgres://cf_system:cf_system_dev@localhost:5432/contentfellow"),
  APP_SECRET: z.string().min(32).default("dev-only-secret-change-me-0123456789abcdef"),
  TRUST_PROXY_HEADER: opt, // e.g. cf-connecting-ip. Unset = do not trust any forwarded address.
  RATE_LIMIT_FACTOR: z.coerce.number().default(1), // raise for automated tests only
  BUSINESS_PROVIDER: z.enum(["sandbox", "photon", "google"]).default("sandbox"),
  PHOTON_URL: z.url().default("https://photon.komoot.io"),
  GOOGLE_PLACES_API_KEY: opt,
  GOOGLE_MAPS_BROWSER_KEY: opt,
  MAP_RENDERER: z.enum(["maplibre", "google"]).default("maplibre"),
  MAP_STYLE_URL: z.string().default("https://tiles.openfreemap.org/styles/positron"),
  AI_PROVIDER: z.enum(["off", "anthropic", "openai"]).default("off"),
  AI_MODEL: opt,
  ANTHROPIC_API_KEY: opt,
  OPENAI_API_KEY: opt,
  AI_MONTHLY_BUDGET_USD: z.coerce.number().default(25),
  AI_DAILY_CALLS_PER_USER: z.coerce.number().default(30),
  MAPS_MONTHLY_BUDGET_USD: z.coerce.number().default(50),
  PAYMENT_PROVIDER: z.enum(["sandbox", "stripe"]).default("sandbox"),
  PAYMENTS_LIVE: bool("false"),
  STRIPE_SECRET_KEY: opt,
  STRIPE_WEBHOOK_SECRET: opt,
  SANDBOX_WEBHOOK_SECRET: z.string().default("sandbox-webhook-secret-dev"),
  EMAIL_PROVIDER: z.enum(["outbox", "resend"]).default("outbox"),
  RESEND_API_KEY: opt,
  EMAIL_FROM: z.string().default("ContentFellow <no-reply@contentfellow.com>"),
  SHEETS_PROVIDER: z.enum(["off", "sandbox", "google"]).default("sandbox"),
  GOOGLE_SERVICE_ACCOUNT_JSON: opt,
  GOOGLE_SHEET_ID: opt,
  UPLOAD_DIR: z.string().default("./.uploads"),
  GOOGLE_SITE_VERIFICATION: opt,
  RELEASE: z.string().default("local"), // set by the release script, shown to Muse and admins
});

export type Env = z.infer<typeof schema>;

export function checkEnv(e: Env): string[] {
  const p: string[] = [];
  const need = (ok: unknown, msg: string) => { if (!ok) p.push(msg); };
  // Google's terms: Places content may only be drawn on a Google map.
  if (e.BUSINESS_PROVIDER === "google") {
    need(e.GOOGLE_PLACES_API_KEY, "BUSINESS_PROVIDER=google needs GOOGLE_PLACES_API_KEY");
    need(e.MAP_RENDERER === "google", "BUSINESS_PROVIDER=google requires MAP_RENDERER=google (Google Places licence)");
  }
  if (e.MAP_RENDERER === "google") need(e.GOOGLE_MAPS_BROWSER_KEY, "MAP_RENDERER=google needs GOOGLE_MAPS_BROWSER_KEY");
  if (e.AI_PROVIDER === "openai") need(e.OPENAI_API_KEY && e.AI_MODEL, "AI_PROVIDER=openai needs OPENAI_API_KEY and AI_MODEL");
  if (e.AI_PROVIDER === "anthropic") need(e.ANTHROPIC_API_KEY, "AI_PROVIDER=anthropic needs ANTHROPIC_API_KEY");
  if (e.PAYMENT_PROVIDER === "stripe") {
    need(e.STRIPE_SECRET_KEY && e.STRIPE_WEBHOOK_SECRET, "PAYMENT_PROVIDER=stripe needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET");
    need(e.PAYMENTS_LIVE || !e.STRIPE_SECRET_KEY?.match(/^(sk|rk)_live_/), "A live Stripe key needs PAYMENTS_LIVE=true");
  }
  if (e.SHEETS_PROVIDER === "google") need(e.GOOGLE_SERVICE_ACCOUNT_JSON && e.GOOGLE_SHEET_ID, "SHEETS_PROVIDER=google needs GOOGLE_SERVICE_ACCOUNT_JSON and GOOGLE_SHEET_ID");
  if (e.EMAIL_PROVIDER === "resend") need(e.RESEND_API_KEY, "EMAIL_PROVIDER=resend needs RESEND_API_KEY");
  if (e.APP_MODE === "demo") need(!e.PAYMENTS_LIVE, "APP_MODE=demo cannot take live payments");
  if (e.APP_MODE === "live") {
    need(e.TRUST_PROXY_HEADER, "APP_MODE=live needs TRUST_PROXY_HEADER (the header your proxy sets with the visitor address), or rate limits can be evaded");
    need(e.RATE_LIMIT_FACTOR === 1, "APP_MODE=live must use RATE_LIMIT_FACTOR=1");
    need(e.APP_URL.startsWith("https://"), "APP_MODE=live needs an https APP_URL");
    need(!e.APP_SECRET.startsWith("dev-only"), "APP_MODE=live needs its own APP_SECRET");
    need(!e.APP_DATABASE_URL.includes("cf_app_dev") && !e.SYSTEM_DATABASE_URL.includes("cf_system_dev"), "APP_MODE=live must not use development database passwords");
    need(e.BUSINESS_PROVIDER !== "sandbox", "APP_MODE=live must not use fictional businesses (BUSINESS_PROVIDER=sandbox)");
    need(e.SANDBOX_WEBHOOK_SECRET !== "sandbox-webhook-secret-dev" || e.PAYMENT_PROVIDER !== "sandbox", "APP_MODE=live with sandbox payments needs its own SANDBOX_WEBHOOK_SECRET");
  }
  return p;
}

export const env: Env = schema.parse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")));
const problems = checkEnv(env);
if (problems.length && !process.env.SKIP_ENV_CHECK) throw new Error("Configuration problems:\n- " + problems.join("\n- "));

export const isDemo = env.APP_MODE === "demo";
