# Test report

Made by `npm run docs` from the test tools' own result files, not typed by hand.

- Run: 2026-12-26 04:04 UTC, on commit bdd48a0 or its direct successor
- Automated tests: **144 passed, 0 failed**
- Where: production build, PostgreSQL 16 with PostGIS, Chromium at desktop and phone size
- **Outside services: every one was a stand-in.** No test used a live Stripe, Google, AI, email or social media account. "Passed" below never means a live connection was proven.

## The 65 acceptance tests

| # | Requirement | Result | Evidence |
| --- | --- | --- | --- |
| 1 | A guest can search creators without registration. | Passed | 3 automated (API and database, browser, desktop, browser, mobile) |
| 2 | A brand can register for free. | Passed | 2 automated (API and database, browser, desktop) |
| 3 | A creator can register for free. | Passed | 2 automated (API and database, browser, desktop) |
| 4 | Countries and cities load from a worldwide dataset. | Passed | 1 automated (API and database) |
| 5 | Users can search small towns. | Passed | 1 automated (API and database) |
| 6 | A brand can search for its actual existing business through an authorised business discovery provider. | Passed with test data only | 2 automated (browser, desktop, browser, mobile). The real provider adapters are written but have not been tried live |
| 7 | Selecting the business places its actual location on the map. | Passed | 3 automated (API and database, browser, desktop, browser, mobile). Uses the fictional business list |
| 8 | The business location becomes the centre for radius and distance calculations. | Passed | 1 automated (API and database) |
| 9 | Business ownership is not automatically assumed. | Passed | 1 automated (API and database) |
| 10 | Manual business location selection works. | Passed | 3 automated (API and database, browser, desktop, browser, mobile) |
| 11 | Radius filtering returns geographically correct results. | Passed | 1 automated (API and database) |
| 12 | Price pins display on the interactive map. | Passed | 2 automated (browser, desktop, browser, mobile) |
| 13 | Clicking a pin opens a compact preview. | Passed | 2 automated (browser, desktop, browser, mobile) |
| 14 | Relevant platform logos appear correctly. | Passed | 2 automated (browser, desktop, browser, mobile) |
| 15 | Clicking a preview opens a full profile. | Passed | 2 automated (browser, desktop, browser, mobile) |
| 16 | AI distinguishes a burger restaurant from a general restaurant. | Passed | 4 automated (unit, browser, desktop, browser, mobile). Tested with the built-in rules and AI switched off. No live AI model was called |
| 17 | Creator classification distinguishes burger reviewers from Chinese food reviewers. | Passed | 3 automated (unit, API and database) |
| 18 | A stronger relevant creator outside the preferred radius can be recommended when Smart Search is enabled. | Passed | 4 automated (unit, API and database, browser, desktop, browser, mobile) |
| 19 | Strict radius mode never returns outside-radius results. | Passed | 3 automated (API and database, browser, desktop, browser, mobile) |
| 20 | The map displays 8–10 options when sufficient genuine eligible inventory exists. | Passed | 1 automated (API and database) |
| 21 | Recommended pins receive accessible visual emphasis. | Passed | 2 automated (browser, desktop, browser, mobile) |
| 22 | AI explanations are concise and grounded in available information. | Passed | 2 automated (unit, API and database) |
| 23 | Creator-side recommendations work in reverse. | Passed | 1 automated (API and database) |
| 24 | Creators can discover genuine brand campaigns using the reverse map. | Passed | 3 automated (API and database, browser, desktop, browser, mobile) |
| 25 | Brands can enter custom budgets. | Passed | 2 automated (API and database, browser, desktop) |
| 26 | Creators can enter custom rates. | Passed | 1 automated (API and database) |
| 27 | Both parties can negotiate and accept offers. | Passed | 3 automated (unit, API and database, browser, desktop) |
| 28 | A complete sandbox booking can be processed. | Passed | 3 automated (unit, API and database, browser, desktop). Test payments only |
| 29 | Platform commissions are calculated correctly. | Passed | 7 automated (unit, API and database) |
| 30 | Admin can configure commission rates. | Passed | 1 automated (API and database) |
| 31 | Creators can manage multiple channels. | Passed | 1 automated (API and database) |
| 32 | Mobile and desktop interfaces work correctly. | Passed | 5 automated (browser, desktop, browser, mobile) |
| 33 | Registration creates a secure database record. | Passed | 1 automated (API and database) |
| 34 | Dashboard totals update automatically. | Passed | 1 automated (API and database) |
| 35 | Admin receives an in-app registration notification. | Passed | 1 automated (API and database) |
| 36 | Campaign bookings generate admin notifications. | Passed | 1 automated (API and database) |
| 37 | Business enquiries generate admin notifications. | Passed | 1 automated (API and database) |
| 38 | Approved reporting fields synchronise to Google Sheets. | Passed | 2 automated (API and database). Google itself was not connected |
| 39 | Failed synchronisation jobs retry without creating duplicate records. | Passed | 1 automated (API and database) |
| 40 | Private credentials and sensitive information are excluded from reporting exports. | Passed | 2 automated (unit, API and database) |
| 41 | Unauthorised users cannot access private accounts. | Passed | 2 automated (API and database) |
| 42 | Unauthorised users cannot access admin routes. | Passed | 1 automated (API and database) |
| 43 | Cross-tenant data access is blocked. | Passed | 1 automated (API and database) |
| 44 | Missing API data is never presented as verified. | Passed | 2 automated (unit, API and database) |
| 45 | Empty search results are handled gracefully. | Passed | 3 automated (API and database, browser, desktop, browser, mobile) |
| 46 | Unsupported locations are handled gracefully. | Passed | 1 automated (API and database) |
| 47 | Imported creator records are deduplicated. | Passed | 1 automated (API and database) |
| 48 | Sensitive information is excluded from public APIs. | Passed | 1 automated (API and database) |
| 49 | Private pages cannot be accessed without authorisation. | Passed | 1 automated (API and database) |
| 50 | Payment webhooks are verified and idempotent. | Passed | 2 automated (unit, API and database) |
| 51 | Administrator MFA is enforced. | Passed | 2 automated (unit, API and database) |
| 52 | Backup restoration works. | Passed | 1 automated (API and database). Also run by hand on a new installation: 234,908 places and all counted tables restored in 10 seconds |
| 53 | Public pages contain appropriate SEO metadata. | Passed | 1 automated (API and database) |
| 54 | Structured data matches visible content. | Passed | 2 automated (API and database) |
| 55 | Private dashboards are excluded from indexing. | Passed | 2 automated (API and database) |
| 56 | Empty and duplicate location pages are excluded from indexing. | Passed | 2 automated (API and database) |
| 57 | Search engine access to approved public pages works. | Passed | 1 automated (API and database) |
| 58 | The software can be deployed from the supplied documentation. | Passed, except containers | By hand on 26 Dec 2026: a clean copy of the repository was installed, built, loaded and started using only the README and .env.example. The Docker images could not be built here because the test machine has no Docker service. The release script was rehearsed with stand-ins, including going back after a failed release |
| 59 | Muse can integrate homepage widgets without rebuilding the application. | Passed | 2 automated (browser, desktop, browser, mobile) |
| 60 | Muse integration permissions are documented and restricted. | Passed | 1 automated (API and database) |
| 61 | GitHub contains no production secrets or private customer data. | Passed | `npm run scan:secrets` checks every tracked file and its whole history |
| 62 | Standard marketplace functionality continues if the AI API becomes unavailable. | Passed | 3 automated (unit, API and database) |
| 63 | Google Drive synchronisation failures do not interrupt customer registration or bookings. | Passed | 2 automated (API and database) |
| 64 | API usage and operating costs are observable. | Passed | 1 automated (API and database) |
| 65 | All critical security findings are resolved or explicitly documented as launch blockers. | Passed for what was tested | No known critical finding is open. The independent penetration test is still needed and is listed as a launch blocker in SECURITY_TEST_REPORT.md |

## What stood in for the real thing

| Service | Used in tests | Code for the real service | Tried with a real account |
| --- | --- | --- | --- |
| Payments | Built-in test provider with signed messages | Stripe Connect adapter | No |
| Business search | 12 fictional businesses | Photon (OpenStreetMap) and Google Places adapters | No |
| Map | Real map code on the bundled world map | OpenFreeMap tiles, Google Maps | No |
| Google Sheets | Database table with the same rules, plus a fake that fails on purpose | Sheets adapter | No |
| AI | Fake provider that succeeds, fails and misbehaves | Anthropic and OpenAI adapters | No |
| Email | Outbox table | Resend adapter | No |
| Social account sign-in | Not built, see KNOWN_LIMITATIONS.md | None | No |

## Run them yourself

```bash
npm run build
npm test                  # unit, API and database tests
npm run test:e2e          # browser tests
npm run scan:secrets && npm audit && npm run lint && npm run typecheck
```

## Every test

| Test | Kind | Result |
| --- | --- | --- |
| server files only take components from client files, because anything else fails when the page is opened | unit | Passed |
| no server secret is read in browser code | unit | Passed |
| [AT-17] [AT-18] creator B (burgers, 32 miles, £250) beats creator A (Chinese food, 3 miles, £80) | unit | Passed |
| a weak match outside the distance is never suggested | unit | Passed |
| [AT-16] a burger restaurant is not just “food” | unit | Passed |
| [AT-16] [AT-17] burger reviewers, Chinese food reviewers and dental clinics are told apart | unit | Passed |
| nothing is invented when the text says nothing | unit | Passed |
| goals shift the weights but they always add up to 1 | unit | Passed |
| [AT-22] reasons are short and only use stored facts | unit | Passed |
| [AT-44] missing audience data is marked as an estimate and never quoted | unit | Passed |
| each creator gets at most one label | unit | Passed |
| [AT-29] the £1,000 example from the brief | unit | Passed |
| [AT-29] a creator's own brand pays 3% commission | unit | Passed |
| [AT-29] paid brand plans: 300 basis points | unit | Passed |
| [AT-29] paid brand plans: 0 basis points | unit | Passed |
| [AT-29] money in always equals money out, for every price up to £50 and awkward rates | unit | Passed |
| the amount left after fees never goes over the budget | unit | Passed |
| prices read well | unit | Passed |
| [AT-50] payment messages need a fresh, correct signature | unit | Passed |
| [AT-51] two-step codes work once and match the published standard | unit | Passed |
| stored secrets are encrypted, and tampering is noticed | unit | Passed |
| a website address can never reach our own network | unit | Passed |
| [AT-40] spreadsheets cannot receive secrets, contact details or formulas | unit | Passed |
| contact details are hidden in messages, prices are not | unit | Passed |
| uploads are judged by their content, not their name | unit | Passed |
| live mode refuses to start with development settings | unit | Passed |
| a live site accepts only real payments | unit | Passed |
| [AT-27] only the other side can accept, and only the terms they saw | unit | Passed |
| [AT-28] the normal path through a booking | unit | Passed |
| finished bookings cannot be changed, and nobody can mark a payment as received by hand | unit | Passed |
| [AT-62] plain sentences become filters without AI | unit | Passed |
| CSV with quotes, commas and line breaks | unit | Passed |
| Excel files are read | unit | Passed |
| channel links are checked | unit | Passed |
| plans stay inside the budget and never add made-up views | unit | Passed |
| published pages are complete, and legal pages say they are drafts | unit | Passed |
| [AT-2] a brand joins free, with one record | API and database | Passed |
| [AT-3] a creator joins free, with one record | API and database | Passed |
| [AT-33] [AT-35] [AT-38] joining creates the record, tells the admin once and fills one spreadsheet row | API and database | Passed |
| joining twice with one email never makes a second account | API and database | Passed |
| weak passwords, under-18s and missing consent are refused | API and database | Passed |
| email links work once: confirm the address, then reset the password | API and database | Passed |
| asking to reset an unknown address looks the same | API and database | Passed |
| eight wrong passwords lock the account | API and database | Passed |
| [AT-51] staff cannot use admin tools without two-step login, and a code works once | API and database | Passed |
| [AT-42] [AT-49] private pages need the right account | API and database | Passed |
| staff roles only reach their own area | API and database | Passed |
| one login can hold a brand and a creator account | API and database | Passed |
| requests from another website are blocked | API and database | Passed |
| extra fields cannot raise anyone's powers | API and database | Passed |
| a person can download their data, without secrets, and staff can erase it | API and database | Passed |
| [AT-41] sessions are safe cookies and logging out ends them | API and database | Passed |
| a login from an unknown browser emails the owner, a known one does not | API and database | Passed |
| [AT-23] [AT-24] a creator sees suitable, approved campaigns with budgets, near them and on the map | API and database | Passed |
| [AT-30] an admin changes commission: new bookings use it, old ones keep theirs | API and database | Passed |
| [AT-34] dashboard totals follow the database | API and database | Passed |
| [AT-37] an enquiry reaches the admin, and bots are ignored | API and database | Passed |
| [AT-38] [AT-39] [AT-63] when Google fails the app carries on, retries, and never writes a row twice | API and database | Passed |
| [AT-40] no spreadsheet column can hold private data, for any sheet | API and database | Passed |
| [AT-47] importing creators finds repeats, refuses bad rows, and never marks anyone verified | API and database | Passed |
| [AT-60] Muse: scoped tokens, no personal data, and sensitive changes wait for a person | API and database | Passed |
| [AT-62] [AT-64] AI is optional: failures fall back, answers are cached, cost is recorded, hidden instructions stay data | API and database | Passed |
| audit entries cannot be changed or deleted, and only old ones expire | API and database | Passed |
| [AT-52] an encrypted backup restores completely, with its security rules, and refuses a wrong key or damage | API and database | Passed |
| [AT-25] [AT-26] [AT-27] any budget, any rate, and offers go back and forth until both agree | API and database | Passed |
| an expired offer cannot be accepted | API and database | Passed |
| [AT-28] [AT-29] [AT-36] a whole booking: £1,000 agreed, £1,050 paid, £850 to the creator, £200 to us | API and database | Passed |
| [AT-29] a creator's own client: 3%, unless they already met here | API and database | Passed |
| agreed fees can never be edited | API and database | Passed |
| [AT-50] payment messages: forged ones are refused, repeats do nothing, wrong amounts are not accepted | API and database | Passed |
| refunds need two different members of staff | API and database | Passed |
| [AT-41] [AT-43] another business cannot see or change a deal, booking, invoice, chat or campaign | API and database | Passed |
| messages hide contact details, count as unread, and stop when blocked | API and database | Passed |
| instant booking only works when the creator allows it | API and database | Passed |
| results download as a safe spreadsheet, for the right account only | API and database | Passed |
| price guidance needs five similar creators and never uses private prices | API and database | Passed |
| demo people, brands and campaigns never appear in live mode | API and database | Passed |
| [AT-55] [AT-56] [AT-57] public pages are open to search and AI crawlers; private, thin and widget pages are not | API and database | Passed |
| [AT-54] real profiles carry matching profile markup without private details | API and database | Passed |
| [AT-63] when the business search provider is down, people can still type a town | API and database | Passed |
| without real payments, nobody can mark a booking as paid on a live site | API and database | Passed |
| [AT-53] every public page has its own title, description, canonical address and one main heading | API and database | Passed |
| [AT-54] structured data is valid and says only what the page shows | API and database | Passed |
| [AT-55] private areas tell search engines to stay away as well as needing a login | API and database | Passed |
| demo content can never be indexed | API and database | Passed |
| [AT-56] thin place pages say so and are marked noindex | API and database | Passed |
| pages carry protective headers | API and database | Passed |
| [AT-31] a creator can list several channels, each with its own numbers | API and database | Passed |
| unapproved creators are not public | API and database | Passed |
| [AT-1] a visitor can search without an account | API and database | Passed |
| [AT-17] [AT-18] the burger example: a burger reviewer 30 or more miles away ranks above nearby general food accounts | API and database | Passed |
| [AT-19] strict mode never goes outside the distance | API and database | Passed |
| [AT-20] 8 to 10 useful options when enough creators exist, and more on request | API and database | Passed |
| [AT-11] distances and the radius agree with a second calculation | API and database | Passed |
| [AT-22] [AT-44] every reason is short, and self-reported numbers are never called verified | API and database | Passed |
| [AT-45] no match gives an empty list, not made-up people | API and database | Passed |
| [AT-46] unsupported places and bad input are handled | API and database | Passed |
| [AT-4] countries and cities on every continent | API and database | Passed |
| [AT-5] small towns, spelling slips and places that share a name | API and database | Passed |
| [AT-7] [AT-8] picking a business gives a point on the map and a centre for distances | API and database | Passed |
| [AT-9] picking a business never proves ownership | API and database | Passed |
| [AT-10] a business can be added by hand | API and database | Passed |
| [AT-48] public answers leave out private data, and names stay hidden when a creator asks | API and database | Passed |
| public pins are moved slightly, so they never mark an exact address | API and database | Passed |
| visitors cannot copy the whole directory | API and database | Passed |
| [AT-62] a sentence becomes a search with AI switched off | API and database | Passed |
| [AT-1] [AT-6] [AT-7] [AT-16] a restaurant owner picks their business and sees creators, with no account | browser, desktop | Passed |
| [AT-10] a business that is not listed can be added by hand on the map | browser, desktop | Passed |
| [AT-12] [AT-13] [AT-14] [AT-15] [AT-21] price pins open a preview, then the full profile | browser, desktop | Passed |
| [AT-18] [AT-19] outside picks are labelled, and the strict filter removes them | browser, desktop | Passed |
| [AT-45] an empty search says what to try next | browser, desktop | Passed |
| [AT-24] a creator browses sponsorships on a map and in a list | browser, desktop | Passed |
| accessibility and width: / | browser, desktop | Passed |
| accessibility and width: /marketplace | browser, desktop | Passed |
| accessibility and width: /creator/smash-patrol | browser, desktop | Passed |
| accessibility and width: /sponsorships | browser, desktop | Passed |
| accessibility and width: /pricing | browser, desktop | Passed |
| accessibility and width: /guides/youtube-sponsorship-cost | browser, desktop | Passed |
| accessibility and width: /login | browser, desktop | Passed |
| accessibility and width: /register | browser, desktop | Passed |
| accessibility and width: /contact | browser, desktop | Passed |
| [AT-32] brand studio works at this screen size | browser, desktop | Passed |
| [AT-32] creator studio works at this screen size | browser, desktop | Passed |
| [AT-59] a widget pasted into another page loads and links back to the app | browser, desktop | Passed |
| [AT-1] [AT-6] [AT-7] [AT-16] a restaurant owner picks their business and sees creators, with no account | browser, mobile | Passed |
| [AT-10] a business that is not listed can be added by hand on the map | browser, mobile | Passed |
| [AT-12] [AT-13] [AT-14] [AT-15] [AT-21] price pins open a preview, then the full profile | browser, mobile | Passed |
| [AT-18] [AT-19] outside picks are labelled, and the strict filter removes them | browser, mobile | Passed |
| [AT-45] an empty search says what to try next | browser, mobile | Passed |
| [AT-24] a creator browses sponsorships on a map and in a list | browser, mobile | Passed |
| accessibility and width: / | browser, mobile | Passed |
| accessibility and width: /marketplace | browser, mobile | Passed |
| accessibility and width: /creator/smash-patrol | browser, mobile | Passed |
| accessibility and width: /sponsorships | browser, mobile | Passed |
| accessibility and width: /pricing | browser, mobile | Passed |
| accessibility and width: /guides/youtube-sponsorship-cost | browser, mobile | Passed |
| accessibility and width: /login | browser, mobile | Passed |
| accessibility and width: /register | browser, mobile | Passed |
| accessibility and width: /contact | browser, mobile | Passed |
| [AT-32] brand studio works at this screen size | browser, mobile | Passed |
| [AT-32] creator studio works at this screen size | browser, mobile | Passed |
| [AT-59] a widget pasted into another page loads and links back to the app | browser, mobile | Passed |
| [AT-32] nothing is cut off on a very small phone with a wide font | browser, mobile | Passed |
| [AT-2] [AT-3] [AT-25] [AT-27] [AT-28] two people join, negotiate, sign, pay in test mode, deliver and review | browser, desktop | Passed |
