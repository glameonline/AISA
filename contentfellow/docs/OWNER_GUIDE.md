# Owner guide

Written for a person who does not code. No API calls, no command line for daily work.

## What you have

A marketplace where businesses find, message, book and pay creators. You earn a fee on each booking. Today it runs with made-up people and pretend payments, so you can click everything safely.

## Your week

| When | What | Where |
| --- | --- | --- |
| Daily, 10 minutes | Approve new creators and campaigns | Admin home shows what is waiting |
| Daily | Answer enquiries and reports | Enquiries, Reports and reviews |
| When it happens | Settle a disagreement | Disputes |
| Weekly | Check money and failed jobs | Money, Integrations and jobs |
| Monthly | Check costs against your limits | Integrations and jobs |

Emails reach you when something needs you. [ADMIN_OPERATIONS.md](ADMIN_OPERATIONS.md) explains each screen.

## Four decisions only you can make

1. **Paid plans or commission only?** Your website promises "commission only, no subscription". Monthly plans exist in the design but are switched off. Suggestion: keep them off, and learn from commission first.
2. **Fees.** 5% from the brand, 15% from the creator. Change them in Settings. A change affects new bookings only.
3. **Who may sell here?** Settings holds the list of topics you refuse. Gambling, tobacco, vapes, weapons, adult content, payday loans and crypto giveaways are refused now.
4. **Which country first?** The app covers the world, but creators must exist where brands look. Suggestion: fill one area, for example Lancashire and Greater Manchester food creators, before advertising more widely.

## Going live, in order

1. Ask a developer (or Muse) to put it on a private test address: [DEPLOYMENT.md](DEPLOYMENT.md).
2. Open the accounts you need: [API_SETUP_CHECKLIST.md](API_SETUP_CHECKLIST.md). You type the keys into the server settings. Never send keys by chat or email.
3. Have a solicitor read the privacy notice, terms and rules. The texts in the app are drafts.
4. Pay for an independent security test.
5. Add your first real creators, with their agreement.
6. Work through [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md). Turn on real payments last.

## Good to know

- **Money.** Stripe holds and moves it. The app never sees card numbers. Do not call it escrow.
- **Phones.** Everything works on a phone, including Admin.
- **Something is wrong?** Admin > Integrations shows what failed and has a Try again button. Google Sheets or AI being down never stops a booking.
- **Locked out?** Use a recovery code from when you set up two-step login. Keep those codes on paper. If they are lost too, a developer with server access can run `npm run admin:reset-two-step -- your@email`.
- **Costs.** About $40 a month to begin with, before AI and Google maps: [OPERATING_COSTS.md](OPERATING_COSTS.md).
