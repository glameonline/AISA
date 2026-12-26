# ContentFellow marketplace

Brands find the right creators near them, or further away when the fit is better. Creators find paid sponsorships. Both agree a price, sign, pay and review in one place. Staff run it from Admin.

**State today:** complete and tested with fictional data and test payments. Not connected to live payments, Google, AI, email or social media accounts, and not deployed. See [LAUNCH_CHECKLIST](docs/LAUNCH_CHECKLIST.md) before going live.

![Search results with a map](docs/screenshots/desktop-find-creators.jpg)

## Try it on your computer

You need Node.js 22 and PostgreSQL 16 with PostGIS.

```bash
# once: a database login that may create databases and roles
sudo -u postgres psql -c "create role cf_owner superuser login password 'cf_owner_dev'"

cp .env.example .env
npm ci
npm run db:reset     # creates the database, loads 234,908 places and the demo
npm run build
npm start            # http://localhost:3000
npm run worker       # second window: emails, spreadsheet rows, payouts
```

`db:reset` deletes and rebuilds the database, and refuses to run on anything but a local demo. To add to an existing database use `db:migrate`, `geo:import`, `db:seed`, and `db:seed:demo` for demo content.

Demo logins, password `Demo-Marketplace-2026`:

| Who | Email |
| --- | --- |
| Brand | brand@demo.contentfellow.example |
| Creator | creator@demo.contentfellow.example |
| Admin (owner) | admin@demo.contentfellow.example |
| Admin (finance) | finance@demo.contentfellow.example |

Admin also asks for a 6-digit code: run `npm run demo:code`. A code works once, so wait 30 seconds for the next one.

**The burger test:** on the home page pick "Burger Barn", choose 10 miles, and search. Burger reviewers further away rank above a Chinese food reviewer 3 miles away, and each says why.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/app` | Pages and web addresses (`brand`, `creator`, `admin`, public pages, `api`) |
| `src/lib` | The rules: search, matching, offers, bookings, fees, security |
| `src/components` | Screen parts |
| `db/migrations` | Database structure, in order |
| `data` | Bundled places, topics, guides, demo content |
| `scripts` | Set-up, backup, restore, import, checks |
| `integrations/react`, `public/widget.js` | Parts for contentfellow.com |
| `deploy`, `Dockerfile`, `docker-compose.yml` | Running it on a server |
| `tests` | 144 automated tests |

## Documents

**For the owner:** [Owner guide](docs/OWNER_GUIDE.md) · [Running Admin](docs/ADMIN_OPERATIONS.md) · [Launch checklist](docs/LAUNCH_CHECKLIST.md) · [Services and keys](docs/API_SETUP_CHECKLIST.md) · [Costs](docs/OPERATING_COSTS.md) · [Known limits](docs/KNOWN_LIMITATIONS.md)

**For Muse:** [Muse guide](docs/MUSE_INTEGRATION.md) · [API](docs/API_DOCUMENTATION.md) · [Deployment](docs/DEPLOYMENT.md)

**Product:** [Specification and features](docs/PRODUCT_SPEC.md) · [Competitors](docs/COMPETITOR_RESEARCH.md) · [Progress](docs/DEVELOPMENT_PROGRESS.md)

**Technical:** [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE_SCHEMA.md) · [Map](docs/MAP_INTEGRATION.md) · [AI](docs/AI_INTEGRATION.md) · [Google Sheets](docs/GOOGLE_DRIVE_AUTOMATION.md) · [Tests](docs/TEST_REPORT.md) · [Speed](docs/PERFORMANCE_REPORT.md)

**Security and data:** [Summary](docs/SECURITY.md) · [Design](docs/SECURITY_ARCHITECTURE.md) · [Threats](docs/THREAT_MODEL.md) · [Test results](docs/SECURITY_TEST_REPORT.md) · [Data protection](docs/DATA_PROTECTION.md) · [Data classes](docs/DATA_CLASSIFICATION.md) · [Incidents](docs/INCIDENT_RESPONSE.md) · [Backups](docs/BACKUP_RECOVERY.md)

**Search engines:** [SEO](docs/SEO_STRATEGY.md) · [AI answers](docs/GEO_AEO_STRATEGY.md) · [Keywords](docs/KEYWORD_MAPPING.md) · [What may be indexed](docs/PUBLIC_INDEXING_RULES.md) · [Structured data](docs/STRUCTURED_DATA.md)

Third-party licences: [THIRD_PARTY_LICENCES.md](THIRD_PARTY_LICENCES.md). Software bill of materials: [docs/sbom.cdx.json](docs/sbom.cdx.json).
