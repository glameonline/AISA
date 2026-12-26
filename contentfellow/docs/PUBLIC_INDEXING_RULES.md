# What search engines may show

| Page | In search results? | In the sitemap? |
| --- | --- | --- |
| Home, marketplace, sponsorships, pricing, how it works, contact | Yes | Yes |
| Published guides and help | Yes | Yes |
| Legal pages | Yes | No |
| Place, topic, platform and industry pages | Only with 3 or more real listings | Same rule |
| Creator profile | Only if approved, claimed, name public, real text and a package | Same rule |
| Sponsorship | While live and public | Same |
| Marketplace with filters | No, points to the main page | No |
| Login, register, studios, deals, bookings, messages, account, Admin | **Never** | No |
| Shared lists, widgets, test payments, API | **Never** | No |
| Anything in demo mode | **Never** | Sitemap is empty |

- "Never" uses the `X-Robots-Tag: noindex` header on every answer, and login where the page is private.
- **Robots.txt and noindex are not locks.** Private pages are protected by login and permission checks.
- The number 3 is in Admin > Settings. Raising it is safe. Setting it to 0 would publish empty pages.
- A closed sponsorship or removed creator leaves the sitemap at once. Search engines may take weeks to forget it: use Removals in Search Console if it is urgent.
- Shared list links are hard to guess, but anyone holding one can open it. Owners can switch them off.
