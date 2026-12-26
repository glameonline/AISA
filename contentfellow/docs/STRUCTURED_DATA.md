# Structured data

Hidden labels that tell search engines what a page is. Rule: **label only what a visitor can see on the same page.** Tests compare the two.

| Page | Types |
| --- | --- |
| Home | Organization, WebSite, Service |
| Creator profile | ProfilePage, Person, Offer when a price is public, breadcrumbs |
| Place, topic, platform, industry | ItemList of the creators shown, breadcrumbs |
| Guide | Article, breadcrumbs |

Left out on purpose:

- **Star ratings.** Added only when enough real reviews exist, and Google's rules allow it for that page type.
- **LocalBusiness** for listed businesses: they are not ours and may not have agreed.
- **FAQ and HowTo** markup: Google no longer shows most of it, and it adds nothing for readers.
- **JobPosting** for sponsorships: they are not jobs.
- Private names, emails, exact places and lowest prices.

After launch, test one page of each type in Google's Rich Results Test and look at Search Console > Enhancements. The code is in `src/lib/jsonld.ts`.
