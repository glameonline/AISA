# Security design

Built with OWASP ASVS 5 Level 2 as the guide. This is our own reading, not an outside assessment.

## Layers

1. **Cloudflare** (prepared, not applied): firewall, bot checks, rate limits, HTTPS.
2. **App headers:** scripts run only with a one-time code, no framing except the widgets on allowed sites, HTTPS forced in live mode.
3. **One gate for every API call:** same-site check → login → role → recent identity check → rate limit → strict input rules.
4. **Database row rules:** the login used for people's requests cannot skip them.
5. **Records:** staff actions, security events and money steps are append-only.

## Login and sessions

| Topic | Choice |
| --- | --- |
| Passwords | 12 characters or more, common ones refused, Argon2id (19 MiB, 2 passes) |
| Wrong tries | 8, then 15 minutes locked and an alert. Also limited by address |
| Sessions | Random token, only its hash is stored. 30 days, or 12 hours for staff. Can be ended from Account |
| Cookie | `__Host-`, HttpOnly, Secure, SameSite=Lax |
| Two-step login | App codes, each used once, and recovery codes. Required for staff, optional for others |
| Ask again | Before refunds, payouts, roles, tokens, data export, deletion |
| New device | Email and a security event |
| Passkeys | **Not built.** App codes can be phished. Recommended next step for staff |

## Who can reach what

- `cf_app`: people's requests. Row rules always apply. No access to logins, jobs, logs or settings.
- `cf_system`: login, worker, payment messages and staff screens, after a permission check. It cannot edit fee records or the audit log.
- `cf_owner`: structure and backups only. Keep it off the web server where you can.

The app and worker share one server setup file today. For stronger separation give the web container its own file without `OWNER_DATABASE_URL` and `BACKUP_KEY`.

## Money

- Prices and fees are worked out on the server from stored data, then frozen.
- Payment messages must be signed, fresh (5 minutes) and are handled once.
- A payment for the wrong amount or currency is refused and raises an alert.
- Payouts wait for: work accepted, no dispute, and 72 hours after any payout change.

## Things people send us

- **Files:** checked by content, not name. JPG, PNG, WebP, PDF, MP4 up to 25 MB. Random names, outside the web folder, permission checked on every download. **No virus scan yet.**
- **Website addresses:** we fetch only public addresses, never our own network, with size, time and redirect limits.
- **Text:** shown as text. Guides allow a small safe set of formatting.
- **AI:** outside text is marked as data. AI has no tools or access.
- **Spreadsheets:** formulas are made harmless both ways.

## Secrets

Read only on the server, checked at start, never logged or sent to the browser. Two-step secrets are encrypted with a key made from `APP_SECRET`. If it is lost or changed, reset each person with `npm run admin:reset-two-step`.

## Muse

A separate API with a token that expires, can be revoked, is limited to chosen permissions and 120 calls a minute. Fees, plans, switches and publishing need a person's approval. See MUSE_INTEGRATION.md.
