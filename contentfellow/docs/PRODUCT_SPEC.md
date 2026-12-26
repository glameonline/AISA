# Product specification and feature list

**Promise:** find the right creators for your business, not just the closest ones.

**Position:** an AI-powered global creator advertising marketplace connecting brands with the right creators, at the right location, within the right budget.

## Who does what

- **Brand:** find or add the business → set a budget and distance → see creators on a map with prices → offer, sign, pay → approve the content → review.
- **Creator:** add channels, topics and packages → get approved → find sponsorships on a map or answer offers → deliver → get paid.
- **Staff:** approve creators and campaigns, settle disputes, watch money, change prices.

Visitors can search without an account. They need a free one to save, message or book.

## What is built

| Area | Included |
| --- | --- |
| Search | Business name, any of 234,908 towns, a dropped pin, or a plain sentence. Distance, topic, budget, platform, size, views, engagement, language, audience country, availability |
| Map | Price pins, clusters, preview cards, distance circle, highlighted best matches, list view for keyboard and screen reader users |
| Matching | Six weighted factors, below. Short reasons that use only stored facts |
| Smart distance | Better matches outside the circle are suggested and labelled. A strict switch turns this off |
| Sponsorship map | The same map for creators, showing live campaigns and what they pay |
| Campaigns | Drafts, templates, staff approval, invitations, applications, planner that builds a mix within a budget |
| Deals | Offers and counter-offers in versions, expiry, one agreement both sides sign, extra charges for travel, licence and exclusivity |
| Bookings | Agreement → pay → create → review → publish → finish, with revisions, disputes and refunds |
| Results | Views, clicks and cost per booking, printable or as a spreadsheet |
| Money | Pounds, US dollars and euros, fixed fees per booking, invoices, statements, payout hold after bank changes |
| Creators | Several channels, 6 topics, packages with price guidance from similar creators, private lowest price, dates away, public media kit, hide my name |
| Agencies | Several brands or creators under one login, team invitations |
| Messages | In-app chat with contact details hidden until a booking exists, files, blocking, reporting |
| Admin | Approvals, money, disputes, imports, pages, categories, prices, integrations, staff, Muse access, privacy requests |
| Public pages | Cities, countries, topics, platforms, industries, 13 guides, help, legal drafts |

## How matching scores

| Factor | Weight | Question it answers |
| --- | ---: | --- |
| Content | 35% | Does this creator make this kind of content? |
| Audience | 25% | Do their followers live where the customers are? |
| Budget | 15% | Does the price fit? |
| Performance | 10% | Do people watch and respond? |
| Location | 10% | Can they get there? |
| Reliability | 5% | Do they finish bookings? |

Creators with nothing to do with the chosen topic are left out. A missing fact scores in the middle and is called an estimate. Admin can change the weights.

## Fees (all can be changed in Admin)

| | Default |
| --- | --- |
| Brand booking fee | 5% on Free, 3% on Pro, 0% on Business |
| Creator commission | 15%, or 3% when the creator brings a brand they have never met here |
| Brand Pro / Business | £99 / £299 a month, **switched off** |
| Creator Pro, featured listing | £19 a month each, **switched off** |

**A decision for you:** contentfellow.com says "commission only, no subscription". Paid plans contradict that, so they are off until you choose. Turning on `paid_plans` shows the prices, but taking a monthly payment is not built yet.

## Extras

On: smart search, campaign planner, instant booking. Off: paid plans, featured listings. Not built: see KNOWN_LIMITATIONS.md.
