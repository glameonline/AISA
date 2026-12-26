# Architecture

One application, one database, one background worker. This is easier to run than several services, and the outside services sit behind small adapters so they can be swapped.

```
Visitor ── Cloudflare (firewall) ── App (Next.js) ──┬── PostgreSQL + PostGIS
contentfellow.com ── widgets in frames ─────────────┤        │ jobs table
Muse ── management API (scoped token) ──────────────┘        │
                                             Worker ─────────┴── email, Google Sheets, payouts
                      Adapters: Stripe · Google Places or Photon · AI · Resend
```

| Part | Choice | Why |
| --- | --- | --- |
| App | Next.js 16, React 19, TypeScript | One language, fast first page, good for search engines |
| Database | PostgreSQL 16, PostGIS, trigram search | Money, permissions, distances and typo-tolerant place names in one place |
| Jobs | A table in the same database | A booking and its email are saved together or not at all |
| Map | MapLibre with OpenFreeMap, falling back to a bundled world map | No key or charge |
| Login | Built in: Argon2id, server sessions, two-step codes | No cost per user |
| Files | Folder on disk | Simple. Move to object storage before using several servers |

## How a request is handled

1. `src/proxy.ts` sets the security headers and a fresh script code for each page.
2. `src/lib/http.ts` checks every API call in the same order: from our own site, logged in, right role, recent identity check if needed, rate limit, valid input.
3. Code in `src/lib` does the work. Anything done for a person goes through `asUser`, so the database checks the row rules again.
4. Side effects go into `jobs`. The worker runs them, retries with growing gaps, and never repeats one with the same key.

## Rules to keep

- Money is whole pence or cents. Fees are worked out on the server and frozen when both sides agree.
- Booking and offer steps change only through `src/lib/machines.ts`.
- `sys` skips row rules. Use it only after the app has checked permission.
- Demo and real records never appear together: each mode reads only its own rows.
- AI may suggest. It never sets a price, moves money or decides access.
- Pages show only what the viewer may see. Private tables are never joined in public queries.
- Applied migrations are never edited.

## Growing

Searches stay under 1 second with 100,000 creators on a test machine (PERFORMANCE_REPORT.md). To run several app servers, first move uploads to shared storage and add an address cache for Photon results. The worker can already run in several copies safely.
