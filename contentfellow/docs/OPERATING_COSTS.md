# Operating costs

Estimates in US dollars before tax, made on 26 December 2026. They are planning figures, not quotes. **Nothing has been bought or switched on.** Change the assumptions in `scripts/docs.mjs` and run `npm run docs` to redo the tables.

<!-- tables -->
### Assumed use each month

| Registered users | 100 | 1,000 | 10,000 | 100,000 |
| --- | ---: | ---: | ---: | ---: |
| People active in the month (30%) | 30 | 300 | 3,000 | 30,000 |
| Other visitors (3 per registered user) | 300 | 3,000 | 30,000 | 300,000 |
| Searches | 690 | 6,900 | 69,000 | 690,000 |
| Map loads | 570 | 5,700 | 57,000 | 570,000 |
| Business lookups | 180 | 1,800 | 18,000 | 180,000 |
| AI requests, after saved answers | 45 | 450 | 4,500 | 45,000 |
| Emails | 410 | 4,100 | 41,000 | 410,000 |
| Stored files, GB | 3 | 21 | 201 | 2,001 |
| Bookings (2 per 100 users) | 2 | 20 | 200 | 2,000 |

### Estimated monthly cost, open map set-up

| Registered users | 100 | 1,000 | 10,000 | 100,000 |
| --- | ---: | ---: | ---: | ---: |
| Web and worker servers | $14 | $32 | $110 | $340 |
| Database with daily backups | $25 | $30 | $75 | $225 |
| Firewall and bot protection | $0 | $25 | $25 | $200 |
| Email | $0 | $20 | $20 | $180 |
| File storage | $0 | <$1 | $4 | $37 |
| Error and uptime monitoring * | $0 | $0 | $26 | $80 |
| Own map tile and search server * | $0 | $0 | $0 | $85 |
| **Total without AI** | $39 | $107 | $260 | $1,147 |
| Add: AI with Claude Haiku 5.5 | <$1 | <$1 | $1 | $13 |
| or: AI with Claude Opus 5.6 (default) | <$1 | $5 | $54 | $540 |
| Add: Google map and business search instead | $0 | $0 | $550 | $6,895 |

Rows marked * are placeholders, not quoted prices.
<!-- /tables -->

## What this tells you

- **Start with the open map and no AI.** Rules handle matching, topic detection and plain-English search without any AI charge.
- **Google maps and business search are the one cost that grows fast.** Google's results may only be shown on Google's map, so choosing its business search means paying for its map too.
- **If you add AI, compare models on your own examples first.** The default is the more capable and dearer model. The cheap one may be good enough for sorting topics, but that has not been measured here.
- Google's volume discounts are left out, so the largest Google figure is on the high side.

## Payment costs

These depend on sales, not users, and come out of your commission.

- Stripe Connect in the UK lists £2 for each creator paid in a month, plus 0.25% and 10p for each payout, on top of card fees ([Stripe Connect pricing](https://stripe.com/gb/connect/pricing)).
- Card fees were not readable on Stripe's UK page when checked. Its European pages show 1.5% + €0.25 for local cards and more for foreign ones. Confirm your own rate before launch.
- Worked example: on a £1,000 deal you earn £200. If card fees were 1.5% + 20p of the £1,050 paid, that is £15.95. The payout costs £2 + £2.13 + 10p. You would keep about £180.
- On a £40 deal you earn £8, and the same costs come to about £3. Small deals still make money, but not much. Refunds do not return the card fee.

## Prices used

| Item | Price | Source |
| --- | --- | --- |
| Servers | $7 (0.5 GB), $25 (1 CPU, 2 GB), $85 (2 CPU, 4 GB) a month | [Render](https://render.com/pricing) |
| Database | $25 a month with $10 of computing included; Small $15, Medium $60, XL $210 | [Supabase](https://supabase.com/pricing) |
| Firewall | Free, Pro $20 (paid yearly, $25 assumed monthly), Business $200 | [Cloudflare](https://www.cloudflare.com/plans/application-services/) |
| File storage | $0.0185 per GB from January 2027, first 10 GB free | [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) |
| Email | 3,000 a month free (100 a day), $20 for 50,000 | [Resend](https://resend.com/pricing). Larger volumes are multiplied up, not quoted |
| Google map | 10,000 loads free, then $7 per 1,000 | [Google Maps Platform](https://developers.google.com/maps/billing-and-pricing/pricing) |
| Google business details | 5,000 free, then $17 per 1,000 | Same |
| AI | Claude Opus 5.6 $4 in / $20 out, Claude Haiku 5.5 $0.10 / $0.50 per million tokens | Anthropic list prices. Assumes 1,500 tokens in and 300 out |
| Google Sheets, OpenFreeMap, login system | No charge | Login is built in |

Render and Supabase are examples used for pricing. The app runs on any host that takes containers and any PostgreSQL 16 with PostGIS. File uploads currently need a disk shared by the web servers; see KNOWN_LIMITATIONS.md before running more than one.

## Limits that stop surprises

| Limit | Setting | What happens |
| --- | --- | --- |
| AI monthly budget | `AI_MONTHLY_BUDGET_USD` (25) | Warning at 80%. At 100% AI stops and the rules take over |
| AI per person | `AI_DAILY_CALLS_PER_USER` (30) | Rules answer after that |
| Google monthly budget | `MAPS_MONTHLY_BUDGET_USD` (50) | Warning at 80%. At 100% business search stops, and typing a town still works |
| Repeat questions | 30-day saved answers | The same question is not paid for twice |
| Visitors | 600 searches a day per address | Asks them to wait |

Spending is counted at list price in **Admin > Integrations and jobs**. The Google limit covers business search only: **the browser map is billed by Google directly, so also set a budget and quota in Google Cloud.**
