# Incident plan

Fill in before launch, and keep a printed copy:

| Role | Name and phone |
| --- | --- |
| Person in charge | |
| Technical contact | |
| Lawyer or data protection adviser | |
| Stripe, hosting and Cloudflare support | |

## First hour

1. **Write down** the time, what was seen and who saw it. Keep writing.
2. **Decide how bad it is.** *Severe:* people's data or money, or staff access. *Serious:* one account or an outage. *Minor:* an attempt that failed.
3. **Contain it** without deleting evidence:

| Problem | Do this |
| --- | --- |
| Staff account taken | Another owner removes the role (this ends all sessions). Then `npm run admin:reset-two-step -- <email>` on the server |
| Customer account taken | Suspend it. Payouts wait 72 hours after a change |
| Muse token leaked | Admin > Security and staff > Revoke |
| Service key leaked | Make a new one at the provider, put it in `.env`, restart, then delete the old one |
| Money going wrong | Pause payouts in Stripe. Stop the worker: `docker compose stop worker` |
| Bad release | Release the previous tag |
| Break-in on the server | Take it offline. Copy the disk. Rebuild on a new server from a clean backup with all new keys |
| Everyone must log in again | `update sessions set revoked_at = now()` as `cf_owner` |

Do not change `APP_SECRET` unless it leaked: each staff member then needs `npm run admin:reset-two-step`.

## Next

4. **Find out** what was reached: Admin > Security and staff (events and audit log), server logs, Cloudflare, Stripe.
5. **Tell people.** Under UK GDPR, report to the [ICO](https://ico.org.uk/for-organisations/report-a-breach/) **within 72 hours of becoming aware** if people could be at risk, and tell those people without delay if the risk is high. Other countries have their own rules. Stripe must be told about payment incidents. Ask your lawyer, but do not let the 72 hours pass.
6. **Recover** with BACKUP_RECOVERY.md. Watch closely for a week.
7. **Learn.** Within two weeks, write what happened, why, and what changes. No blame. Add a test.

## How you will notice

Built-in alerts: locked accounts, new-device logins, refused payment messages, failed jobs, spending limits. Also needed, and not included: an uptime monitor, error tracking, and Stripe and Cloudflare alerts to a phone.

Practise once before launch: pretend a Muse token leaked, and time how long it takes to revoke it.
