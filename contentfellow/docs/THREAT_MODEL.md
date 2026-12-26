# Threat model

**What we protect:** money, private messages and contact details, creators' lowest prices, brand budgets, staff powers, and trust in ratings.

**Who might attack:** account thieves, fake creators or brands, competitors copying the directory, unhappy users, a careless or dishonest member of staff, and poisoned software packages.

**Where trust changes:** browser to app, app to database, outside services to app, Muse to app, staff to money, GitHub to production.

| Threat | Protection | What remains | Tested |
| --- | --- | --- | --- |
| Guessing or reusing passwords | Slow hashing, lock, address limits, new-device email | Phishing. People reusing passwords | Yes |
| Staff account stolen | Two-step login, 12-hour sessions, ask again, roles | App codes can be phished. Add passkeys | Yes |
| Seeing another account's data | Permission check and database row rules | A mistake in code that uses `cf_system` | Yes |
| Changing price or fee in the browser | Server works them out. Frozen record | None known | Yes |
| Fake or repeated payment message | Signature, time limit, handled once | A stolen webhook secret | Yes, with the test provider |
| Payout sent to a thief | Ask again, email, 72-hour wait | Owner ignores the email | Partly. The live wait was not run |
| Dishonest staff refund | Two people | Two people working together | Yes |
| Off-platform deals | Contact details hidden until booking | Clever spelling gets through | Yes, common cases |
| Fake followers or reviews | Numbers labelled by source, reviews only after real bookings, manual approval | Self-reported numbers can be false | Yes |
| Pretending to own a business or channel | Never assumed. Staff check | Human error | Yes |
| Copying the directory | 72 results and 600 searches a day for visitors | Slow copying from many addresses | Yes |
| Harmful file | Type by content, no scripts, forced safe headers | A harmful PDF. Add a virus scan | Yes |
| Making our server fetch private addresses | Blocks internal addresses, fixes the address before connecting | New address tricks | Yes |
| Script in a page, request from another site | Strict script rules, same-site check | Browser bugs | Yes |
| AI tricked by hidden instructions | No tools, fixed answer form, known topics only | A wrong topic suggestion | Yes, with a fake AI |
| Poisoned package | Lock file, vulnerability scan, few packages | A brand-new attack | Scans only |
| Leaked key | Secret scan, server only | A key shared by a person | Yes |
| Muse token stolen | Limited permissions, expiry, human approval | Reading totals until revoked | Yes |
| Flood of traffic | Rate limits. Cloudflare when applied | Without Cloudflare the server can be overwhelmed | Rate limits only |
| Losing the server | Encrypted backups, tested restore | Copies kept only on that server | Yes |
| Finding a home address | Town only, pin moved | A creator typing it in their bio | Yes |

Review this list when a payment, login or outside service changes, and at least twice a year.
