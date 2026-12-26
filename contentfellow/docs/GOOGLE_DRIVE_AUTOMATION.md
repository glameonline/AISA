# Google Sheets reports

The database is the truth. The spreadsheet is a copy for reading, updated within seconds. Editing it changes nothing in the app.

## What is copied

| Tab | Columns |
| --- | --- |
| Brand registrations | ID, date, name, type, country, plan, verification, status |
| Creator registrations | ID, date, display name, type, city, country, profile status, verification |
| Bookings | ID, date, brand ID, creator, state, currency, agreed price, due |
| Enquiries | ID, date, type, company, status |
| Campaign status | ID, date, title, brand ID, status, how, deadline |
| Performance | ID, published link, views, clicks, source |
| Revenue | ID, currency, agreed price, brand fee, commission, our revenue, refunded, state |

Never copied: emails, phone numbers, messages, passwords, tokens, payout details, agreements. The column list is fixed in `src/lib/sheets.ts`, and a test fails if a private one is added. A sole trader's name is still personal data, so share the sheet only with people who need it.

## Set up

1. In Google Cloud make a project and switch on **Google Sheets API**.
2. Create a **service account** and download its JSON key. Treat it like a password.
3. Make an empty spreadsheet and share it with the service account's email as Editor.
4. Set `SHEETS_PROVIDER=google`, `GOOGLE_SHEET_ID` (from the sheet's address) and `GOOGLE_SERVICE_ACCOUNT_JSON` (on one line), then restart.

The app makes the tabs. Until then rows are stored inside the app, so you can check them. Rows from before you connect are not sent by themselves.

Muse's own Google Drive connection is separate. Share the sheet with Muse if it should read it.

## When Google is down

Registration and bookings carry on. The job retries with growing gaps, then shows as failed in Admin > Integrations, with a button to try again. One row per ID, so retries never make a second row.

**Not tested with a real Google account.** The rules were tested with a stand-in that fails on purpose.
