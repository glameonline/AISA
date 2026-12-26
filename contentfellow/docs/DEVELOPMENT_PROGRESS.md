# Progress

Last updated 26 December 2026.

| Stage | State |
| --- | --- |
| 1. Research, design, threats | Done |
| 2. Accounts, roles, database rules | Done |
| 3. Places, business search, map | Done. Live services not connected |
| 4. Creator profiles, search, matching | Done |
| 5. Campaigns, sponsorship map | Done |
| 6. Offers, agreements, bookings, test payments | Done |
| 7. Messages, alerts, email, Sheets | Done. Live services not connected |
| 8. Admin, imports, moderation | Done |
| 9. Public pages, search engines | Done |
| 10. Muse API and widgets | Done. Not tried in Muse |
| 11. Security, backups, release scripts | Done. Not deployed |
| 12. Testing and documents | Done |

**Last checked point:** see the date and commit in [TEST_REPORT.md](TEST_REPORT.md).

## Next, in order

1. Staging site, then connect email, business search and Stripe in test mode
2. Virus scan, uploads on shared storage, passkeys for staff
3. YouTube sign-in to prove channel ownership and numbers
4. Independent security test and legal review
5. Launch in one area
6. Later: check edited profiles again, languages, plan payments if you want them

## Choices made, and why

- One app and one database: cheaper and simpler to look after than many services.
- Open map by default: no cost or key.
- Own login: no charge per user, and row rules in the database.
- AI off by default: rules pass the burger test alone.
- Paid plans off: the live website promises commission only.
- The brand's booking fee still applies when a creator brings their own brand. Only the commission drops to 3%.
