# Muse guide

How to connect, look after and extend this app from Muse.

## Two things to settle first

1. **What Muse can do is not confirmed here.** This guide was written without access to Muse. Check that it can add a script tag or React component to a page, send HTTPS requests with a secret header, and keep that secret on a server.
2. **Muse's existing GitHub and Google Drive connections do not give it access to this app.** It needs its own token.

## Recommended layout

| Address | Who runs it |
| --- | --- |
| `contentfellow.com` | Muse: marketing pages and agency services |
| `app.contentfellow.com` | This app: `/marketplace`, `/creator/<name>`, `/brand`, `/creator`, `/admin` |

Link between the two. Showing the app under `contentfellow.com/marketplace` is possible only with a proxy in front of both. The app expects to own its whole address, so that needs development and testing. Start with the subdomain.

Login stays in the app. Muse accounts are separate, and there is no shared login.

## Widgets for the website

```html
<div data-contentfellow="search"></div>
<script src="https://app.contentfellow.com/widget.js" async></script>
```

| Widget | Shows | Settings |
| --- | --- | --- |
| `search` | Business search | |
| `creators` | Creator cards | `data-niches`, `data-country`, `data-lat`, `data-lon`, `data-miles`, `data-platforms`, `data-count` |
| `creator` | One creator | `data-slug` |
| `sponsorships` | Live sponsorships | `data-niches`, `data-country`, `data-count` |
| `categories`, `pricing`, `buttons` | Topics, fees, join buttons | |

For React use `integrations/react/ContentFellowWidget.tsx`. It also has `contentFellowLinks(app)` with the right links.

Widgets are frames, so they cannot break the page or read it. They resize themselves and open links in the full window. List every site that shows them in `EMBED_ORIGINS`, or the browser refuses. Search engines do not count frame content as part of your page, so write real text around them.

Suggested home page: search widget at the top, three `creators`, one `sponsorships`, then the existing services. Keep the current AI visibility and agency pages; the marketplace adds to them.

## Management token

Admin > Security and staff > New token. Choose the fewest permissions and the shortest time. It is shown once. Store it as a server secret in Muse, never in a page.

| Permission | Lets Muse |
| --- | --- |
| `metrics:read` | Read totals |
| `activity:read` | See new registrations and events by ID, without names |
| `health:read` | See version, jobs, connections and costs |
| `content:write` | Save **draft** guides and help pages |
| `categories:write` | Improve topic names and keywords |
| `changes:request` | Ask for a change to fees, plans, switches, weights or publishing |

A person approves each request in Admin > Muse requests.

**Muse cannot, by design:** deploy, read names, emails or messages, refund or pay, approve people, change staff, delete accounts, or reach the database. Do not give it a database password to get round this.

Calls and examples: [API_DOCUMENTATION.md](API_DOCUMENTATION.md).

## Regular jobs for Muse

| How often | Job | Calls |
| --- | --- | --- |
| Hourly | Warn the owner about failed jobs or a budget over 80% | `GET health` |
| Daily | Short report of new activity | `GET activity`, `GET metrics` |
| Weekly | Draft one guide from real questions | `POST pages`, then `POST changes` with `content.publish` |
| Monthly | Suggest keywords for searches that found nothing | `PATCH categories` |

## Changing the code

1. Read `ARCHITECTURE.md`, above all "Rules to keep".
2. Work on a branch. Never commit `.env`.
3. Database change? Add `db/migrations/007_name.sql`. Never edit an old one. It must also work with the version before it.
4. Add a test. Run `npm run typecheck && npm run lint && npm test && npm run test:e2e`.
5. Open a pull request. A person reviews it, tries staging and releases.

| To change | Go to |
| --- | --- |
| Words on a page | `src/app/.../page.tsx`; guides in Admin > Pages |
| Colours and buttons | `src/app/globals.css` |
| Fees, plans, weights, switches | Admin > Settings, no code |
| Matching rules | `src/lib/matching.ts` |
| A new outside service | `src/lib/business.ts`, `payments.ts`, `ai.ts`, `sheets.ts` or `email.ts` |
| A new permission for Muse | `src/lib/mgmt.ts`, with a test |

## Before connecting the live site

- [ ] Staging works and Muse has a staging token only
- [ ] Widgets appear on a test page at phone size
- [ ] `EMBED_ORIGINS` holds only your own sites
- [ ] The owner has approved changes to contentfellow.com in writing
