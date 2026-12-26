# Services and keys

You do this once. After that the app makes every call itself, saves repeat answers, retries failures and stops at your limits.

**None of these is connected yet.** "Written" means the code follows the provider's public documentation, but has never run against a real account.

| Service | Needed? | What for | Cost | State |
| --- | --- | --- | --- | --- |
| Server and PostgreSQL | **Yes** | Runs the app | From about $40 a month | Tested here, not deployed |
| Domain and Cloudflare | **Yes** | Address, HTTPS, firewall | Free, or $20 to $25 a month for the full firewall | Rules prepared, not applied |
| Resend | **Yes** | Confirm accounts, reset passwords, alerts | Free to 3,000 emails a month | Written |
| Business search: Photon or Google Places | **Yes, one** | Find a business by name | Photon free for light use. Google free to 5,000, then $17 per 1,000 | Written |
| Stripe Connect | To take money | Card payments and creator payouts | Per payment, see OPERATING_COSTS.md | Written |
| Google Sheets | Optional | Copy of reports | Free | Written |
| Google Maps in the browser | Only with Google Places | Google requires its map | Free to 10,000 loads, then $7 per 1,000 | Written |
| Anthropic or OpenAI | Optional | Better understanding of businesses and sentences | Your limit, $25 by default | Written |
| Search Console | Recommended | See how Google finds you | Free | Setting ready |
| YouTube, Instagram, TikTok sign-in | Optional | Prove channel ownership and numbers | Free, needs approval from each | **Not built** |
| Error and uptime monitoring | **Yes** for launch | Know when it breaks | Varies | Not chosen |

## Where keys go

Into `.env` on the server, never in GitHub, chat, email or a spreadsheet. Every setting is explained in `.env.example`. After a change, restart. In live mode the app refuses to start if something unsafe is set, and says what. Admin > Integrations shows which are connected, never the key itself.

## Steps

**Email (Resend).** Add `contentfellow.com`, put the DNS records it gives you in Cloudflare, make a key that can only send.
`EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`
Check: register with your own address and open the link.

**Stripe Connect.** Complete the business checks. Start in Stripe's test mode.
`PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY=sk_test_…`, `STRIPE_WEBHOOK_SECRET`
Add a webhook to `https://app…/api/webhooks/stripe`, including events from connected accounts:
`account.updated`, `charge.dispute.created`, `charge.failed`, `charge.succeeded`, `checkout.session.async_payment_failed`, `checkout.session.async_payment_succeeded`, `checkout.session.completed`, `checkout.session.expired`
Check: do one full booking, one refund and one payout with test cards. Only after LAUNCH_CHECKLIST.md is complete use the live key and set `PAYMENTS_LIVE=true`.

**Business search.** See [MAP_INTEGRATION.md](MAP_INTEGRATION.md).
Check: search for five businesses you know, and see each pin in the right street.

**Google Sheets.** See [GOOGLE_DRIVE_AUTOMATION.md](GOOGLE_DRIVE_AUTOMATION.md).
Check: register a test brand and see one row appear.

**AI.** See [AI_INTEGRATION.md](AI_INTEGRATION.md).
Check: compare results with it on and off before keeping it.

**Search Console.** Add the site, choose HTML tag, and copy the code into `GOOGLE_SITE_VERIFICATION`. Submit `/sitemap.xml` after launch.
