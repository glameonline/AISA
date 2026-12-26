# Deployment

**Nothing is deployed. Do not put this over the current website.** It is made to live on its own address, `app.contentfellow.com`.

Tested here: installing, building, loading data, starting and backing up from a clean copy without containers. **Not tested here:** building the Docker images, a real server, and the GitHub release button. Try all three on staging first.

## What you need

One Linux server with Docker (2 GB memory to begin with), a domain on Cloudflare, and somewhere else to keep backups.

## First time

```bash
git clone <repository> /srv/repo && ln -s /srv/repo/contentfellow /srv/contentfellow
cd /srv/contentfellow && cp .env.example .env && chmod 600 .env
```

Fill in `.env`:

| Setting | Value |
| --- | --- |
| `APP_MODE`, `APP_URL` | `demo` on staging, `live` on production; the https address |
| `APP_SECRET`, `BACKUP_KEY` | New random values. Keep copies in a password manager |
| `DB_OWNER_PASSWORD` | A new password |
| The three `…DATABASE_URL` | Host `db`, three different passwords, the first the same as above |
| `TRUST_PROXY_HEADER` | `cf-connecting-ip`, only when visitors cannot reach the server directly |
| `IMAGE` | The image name, for example `ghcr.io/<owner>/<repository>/contentfellow` |

Without a registry, leave `IMAGE` out and build on the server:

```bash
docker compose build app worker migrate
docker compose run --rm migrate
docker compose run --rm worker node_modules/.bin/tsx scripts/import-geonames.ts
docker compose run --rm worker node_modules/.bin/tsx scripts/seed.ts          # add --demo on staging only
docker compose run --rm worker node_modules/.bin/tsx scripts/create-admin.ts you@example.com "Your Name"
docker compose up -d
```

The last command before starting prints a one-time password. Log in at once and set up two-step login.

**Put HTTPS in front.** The app listens only on `127.0.0.1:3000`. Cloudflare Tunnel is the simplest: no open ports, and nobody can go round the firewall. Then add the rules in `deploy/cloudflare/rules.json`, first in log mode.

**Schedule backups:** see [BACKUP_RECOVERY.md](BACKUP_RECOVERY.md).

## Going live before Stripe is ready

This works as an early-access launch: real accounts, profiles, search, offers and agreements, but **no payments**. In live mode the app refuses test payments, so nobody can mark a booking as paid. Payments open only with `PAYMENT_PROVIDER=stripe` and `PAYMENTS_LIVE=true`.

Settings that differ from staging: `APP_MODE=live`, `BUSINESS_PROVIDER=photon` (or `google` with `MAP_RENDERER=google`), `PAYMENT_PROVIDER=sandbox`, `PAYMENTS_LIVE=false`, a new `SANDBOX_WEBHOOK_SECRET`, `EMAIL_PROVIDER=resend` with a verified sending domain, `SHEETS_PROVIDER=off`. Without working email, people cannot confirm their address, so they cannot send offers or reset a password. Use a new, empty database and load it **without** `--demo`.

## Releasing a new version

On the server: `deploy/release.sh <tag>`. It backs up, updates the database, starts the new version and checks it. If the check fails it goes back to the old one.

From GitHub: Actions > ContentFellow release > Run. A push never deploys. Set up two GitHub environments, `staging` and `production`, with:

- secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`
- required reviewers on production. **Without them the typed confirmation is the only safeguard**

The server must be logged in to the image registry with a read-only token. The deploy user needs Docker, which is as powerful as root: use a separate key and nothing else on it.

**Going back:** run the release with the previous tag (in `.release.previous`). The database is not rolled back, so each migration must also work with the version before it.

## Staging

A second copy with its own database, keys and `APP_MODE=demo`. Never copy real people's data into it.

## Without Docker

Any host with Node 22 and PostgreSQL 16 with PostGIS works: `npm ci`, `npm run build`, `npm run db:migrate`, then keep `npm start` and `npm run worker` running. On a managed database, the owner login must be able to create roles and extensions (`postgis`, `pg_trgm`, `citext`, `pgcrypto`). The worker must run, or emails, payouts and reports stop.

## Health

`/api/health` answers `{"ok":true}` when the app and database work. Point an uptime monitor at it, and watch Admin > Integrations for stuck jobs.
