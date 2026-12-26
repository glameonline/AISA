# Launch checklist

Do not skip a **must**. Tick with a name and date.

## 1. Private test site

- [ ] **Must** Staging runs from DEPLOYMENT.md, Docker images build
- [ ] **Must** Email arrives, and is not in spam
- [ ] **Must** Business search finds 20 real local businesses at the right spot
- [ ] **Must** Full test booking in Stripe test mode: pay, deliver, approve, pay out, refund, dispute
- [ ] Google Sheet fills, and catches up after being disconnected
- [ ] AI compared with rules on 50 businesses, or left off
- [ ] Tried on a real iPhone and a real Android phone
- [ ] Three local business owners finish a search without help

## 2. Safety

- [ ] **Must** Independent penetration test done, serious findings fixed
- [ ] **Must** Cloudflare in front, server not reachable directly
- [ ] **Must** Nightly backup copied to another provider, one restore done
- [ ] **Must** Point-in-time recovery on
- [ ] **Must** Virus scan for uploads
- [ ] **Must** At least two staff with two-step login, recovery codes stored
- [ ] **Must** Uptime and error alerts reach a phone
- [ ] Web container without the owner database login
- [ ] Incident plan names filled in, one practice

## 3. Law and money

- [ ] **Must** Lawyer approved privacy notice, terms, content rules, refunds
- [ ] **Must** DPIA done, ICO fee paid, agreements signed with each company
- [ ] **Must** Advice on the Online Safety Act and HMRC platform reporting
- [ ] **Must** Accountant agreed VAT on fees and invoices
- [ ] **Must** Stripe has approved the business model
- [ ] **Must** Decision: commission only, or paid plans. The website and app say the same
- [ ] Insurance checked

## 4. Content

- [ ] **Must** Real creators who agreed to be listed. Aim for 30 in the first area
- [ ] **Must** Exchange rates set
- [ ] Postcodes and villages loaded
- [ ] Guides read and approved
- [ ] No demo record on the live site (the app also blocks this)

## 5. Switch on

- [ ] **Must** Written approval from the owner
- [ ] New empty production database, `APP_MODE=live`, `PAYMENTS_LIVE=false`
- [ ] Widgets on contentfellow.com, after approval
- [ ] Search Console set up, sitemap sent
- [ ] One week with invited users only
- [ ] **Must** Every point in 2 and 3 done, then `PAYMENTS_LIVE=true`
- [ ] First real booking watched from start to finish

## First month

Check daily: failed jobs, disputes, costs, security events. Check weekly: searches with no result, places without creators.
