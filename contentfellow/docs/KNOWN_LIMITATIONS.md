# Known limits

## Not connected or never tried live

Stripe, Google Places, Google Maps, Photon, Google Sheets, Resend, Anthropic and OpenAI are written from public documentation and tested with stand-ins only. Expect small fixes on first contact. The Docker images and GitHub release have never been run.

## Not built

| Missing | What happens instead |
| --- | --- |
| Sign-in with YouTube, Instagram, TikTok | Numbers are entered by the creator and labelled "self-reported". Staff check links |
| Taking monthly payments for plans, or for featured listings | Both switched off |
| Passkeys | App codes and recovery codes |
| Virus scan of uploads | Type check, 25 MB limit |
| Files on shared storage | Kept on the server's disk. Needed before running several app servers |
| Phone app, push alerts, live chat updates | Works in a phone browser. Pages refresh, email alerts |
| Other languages | English only. Creators can be found by language |
| VAT on invoices | Invoices show fees without VAT. Ask your accountant before launch |
| Automatic fake-follower check | Staff judgement and warnings |
| Reminders to people whose data was imported | You must tell them yourself |

Optional extras from the specification that were left out so the core stayed simple:

| Extra | What there is today |
| --- | --- |
| Referral programmes, discount codes | Nothing yet |
| Paying several creators in one checkout | Each booking is paid by itself |
| Automatic affiliate tracking | Affiliate campaigns can be created. Clicks and sales are typed in by the creator |
| Automatic repeat bookings | "Recurring" can be chosen on a campaign. Each booking is still made by hand |
| Audience overlap, competitor sponsorships, market trends | The planner estimates views and cost. For the rest there is no reliable data for them yet |
| Guardians for under-18s | Under-18s cannot register |
| Meaning-based search (pgvector) | Keywords and related topics, plus optional AI |
| Other language versions (hreflang) | English only, so not needed yet |

## Works, but know this

- **Places:** 234,908 places of 500 people or more. No postcodes until you load them (MAP_INTEGRATION.md). Short words can show a faraway city first ("burn"), so type more letters or pick a country. Search in non-Latin letters works for main cities, but the order can be odd.
- **Money:** pounds, dollars and euros only. Exchange rates are **examples** until finance sets them. They affect comparison, not what people pay.
- **Edited profiles** of approved creators go live without a second check.
- **Topic search** takes about 0.7 seconds with 100,000 creators. Fine now, worth improving later.
- **Matching** depends on what creators write about themselves. It is a rule-based score, not a prediction of sales.
- **One member of staff cannot finish a refund.** Two are needed.
- **Speed and scale** were measured on one test machine, not on real phones or under load.
- **Text in other alphabets** uses the phone's own font.
- **Contact details in chat** are hidden by pattern. Determined people can get round it.
- **Orange buttons use dark text.** White on #F97316 is too faint to pass accessibility rules.
- **Prices and keyword research** in these documents are from December 2026. No search volumes were available.
- **Legal texts** are drafts.
