# Data classes

| Class | Examples | Rules |
| --- | --- | --- |
| **Public** | Approved profile, public prices, live sponsorships, guides, reviews | Anyone may see it |
| **Internal** | Account IDs, statuses, totals, categories, settings | Staff and Muse, by permission |
| **Confidential** | Emails, names not made public, messages, budgets, offers, lowest prices, invoices, files | Owner of the data, the other side of the deal where needed, staff with a reason. Never in public answers, logs, reports or AI requests |
| **Restricted** | Password hashes, two-step secrets, session and Muse tokens, service keys, backups | The system only. Hashed or encrypted. Never shown again after creation |
| **Never collected** | Card and bank numbers, identity documents, social media passwords, home addresses, live location | Stripe collects payment and identity details itself |

| Where | Class of the most sensitive data |
| --- | --- |
| `users`, `sessions`, `auth_tokens`, `mgmt_tokens` | Restricted |
| `messages`, `conversations`, `offers`, `deals`, `bookings`, `creator_private`, `uploads`, `enquiries`, `email_outbox` | Confidential |
| `campaigns` | Confidential total budget, public pay range |
| `creators`, `channels`, `packages` | Public once approved, except the hidden name and links |
| `audit_log`, `security_events` | Confidential. Addresses are stored as hashes |
| `places`, `categories`, `plans` | Public |
| Google Sheet | Internal |

New field? Decide its class first. Anything Confidential needs a row rule and a test that other accounts cannot read it.
