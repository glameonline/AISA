# API

Two APIs with different doors:

- **App API** (`/api/…`) for the app's own pages. Uses the login cookie. Changes are accepted only from the app's own address.
- **Management API** (`/api/mgmt/v1/…`) for Muse. Uses a token made in Admin.

Errors always look like `{"error":{"code":"login_required","message":"Please log in…"}}`. Show the message, act on the code. Codes: 400 bad input, 401 log in, 403 not allowed, 404 missing, 409 changed meanwhile, 429 slow down, 503 an outside service is down.

## Management API

Send `Authorization: Bearer cfm_…`. 120 calls a minute per token.

| Call | Permission | What it does |
| --- | --- | --- |
| `GET metrics` | `metrics:read` | Totals, money by currency, weekly sign-ups |
| `GET activity` | `activity:read` | Latest registrations, campaigns, enquiries and alert types by ID. No names |
| `GET health` | `health:read` | Version, jobs, connected services, use and cost this month |
| `GET pages`, `POST pages` | `content:write` | List pages, save a **draft** guide or help page |
| `GET categories`, `PATCH categories` | `categories:write` | Read topics, change a label and its keywords |
| `GET changes`, `POST changes` | `changes:request` | Ask for a sensitive change. A person approves it in Admin |

```bash
curl https://app.example.com/api/mgmt/v1/changes -H "Authorization: Bearer $TOKEN" -H "content-type: application/json" \
  -d '{"action":"content.publish","payload":{"slug":"my-guide","published":true}}'
```

| Change | Payload |
| --- | --- |
| `fees.update` | `creator_marketplace_bps`, `creator_originated_bps`, `featured_listing_minor` |
| `plan.update` | `id`, `monthly_minor`, `booking_fee_bps` |
| `flag.set` | `key`, `enabled` |
| `matching.update` | `content`, `audience`, `budget`, `performance`, `geography`, `reliability` (add up to 100) |
| `content.publish` | `slug`, `published` |

There is no call to deploy, refund, pay out, delete an account or read personal data.

## App API, open to visitors

| Call | Main settings |
| --- | --- |
| `GET /api/creators` | `lat`, `lon`, `miles`, `scope` (radius, country, world), `country`, `niches`, `platforms`, `budget`, `currency`, `tier`, `minFollowers`, `minViews`, `language`, `audience`, `strict=1`, `sort`, `offset`, `limit` (48 at most) |
| `GET /api/creators/{id}` | One public profile |
| `GET /api/campaigns` | Live sponsorships, with similar settings |
| `GET /api/places?q=` | Towns, cities, postcodes if loaded |
| `GET /api/business/search?q=&session=`, `/detail` | Business names. `session` is a random UUID per search |
| `POST /api/business/understand` | Suggests topics from a name, description or website |
| `POST /api/brief` | Turns a sentence into search settings |
| `POST /api/enquiries` | Contact form |
| `GET /api/health` | `{"ok":true}` |

Visitors get 72 results per search and 600 searches a day. After that the answer is `login_required`.

## App API, logged in

| Call | Who | Actions |
| --- | --- | --- |
| `POST /api/auth/{action}` | Anyone | register, login, logout, verify, forgot, reset, mfa-begin, mfa-enable, stepup, sessions-end |
| `POST /api/creator` | Creator | profile, rates, privacy, audience, channel, content, package, away, submit, verify |
| `POST /api/deals`, `/api/deals/{id}` | Both | offer, instant; accept, decline, counter, withdraw (needs the `termsHash` you saw) |
| `POST /api/bookings/{id}` | Both | sign, pay, submit, request_revision, approve, publish, complete, cancel, dispute, review |
| `GET, POST /api/campaigns`, `POST, PUT /api/campaigns/{id}` | Both | Create, edit, send for approval, apply, invite |
| `GET /api/report` | Members | Own results as a CSV file |
| `/api/conversations`, `/api/uploads`, `/api/files/{id}`, `/api/saved`, `/api/plan`, `/api/notifications`, `/api/orgs`, `/api/payouts`, `/api/privacy` | Members | Chat, files, lists, planner, alerts, accounts, payout set-up, my data |
| `POST /api/admin/{action}` | Staff with two-step login | See ADMIN_OPERATIONS.md |
| `POST /api/webhooks/{provider}` | Payment provider | Signed messages, 5-minute limit, each handled once |

Exact fields are the validation rules at the top of each `route.ts` in `src/app/api`. Working examples of a full deal are in `tests/support/client.ts`.
