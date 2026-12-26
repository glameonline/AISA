# Security summary

**Report a problem privately** to the address the owner sets up for it (suggested: `security@contentfellow.com`). Do not open a public GitHub issue.

No software is unhackable. This one has not been independently tested or certified. **An authorised outside penetration test is required before launch.**

## What protects people

- Long passwords stored with Argon2id. Accounts lock for 15 minutes after 8 wrong tries.
- Staff must use two-step login. Sensitive actions ask again.
- The database itself checks who may see each private row, as well as the app.
- Payments happen on Stripe's pages. Card numbers never reach us.
- Refunds need two different members of staff. New payout details delay payouts by 72 hours.
- Contact details stay hidden in chat until there is a booking.
- Backups are encrypted, and restoring them is tested.
- Staff actions go in a log that cannot be edited.

## Rules for anyone who works on this

1. No keys, customer data or database copies in GitHub, chat or tickets.
2. Production changes need a named person's approval. A push never deploys.
3. Never test on real accounts. Use the demo.
4. Muse and other tools get a limited token, never a database login.
5. Never edit an applied migration or switch off a security test.

## Checks on every change

Types, code rules, unit, API, database and browser tests, secret scan of files and history, known-vulnerability scan, code pattern scan (advisory), bill of materials. Dependabot proposes updates weekly.

More: [design](SECURITY_ARCHITECTURE.md), [threats](THREAT_MODEL.md), [results](SECURITY_TEST_REPORT.md), [incidents](INCIDENT_RESPONSE.md).
