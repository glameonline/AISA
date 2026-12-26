# Being used by AI answers

Tools such as Google's AI answers, ChatGPT and Perplexity quote pages that answer clearly and can be trusted. Nobody can promise a mention.

## What is built

- Every guide starts with a short, complete answer, then the details, a table where it helps, and a date.
- Pages are full text from the server, so a reader without scripts sees everything.
- Facts come from the database: how many creators, what prices, when updated.
- The business is described the same way everywhere (name, links, Instagram).
- Clear names for each thing: platform, topic, place, price.
- `/llms.txt` lists the main pages. **This is an experiment.** Search engines have not said they use it.
- Useful crawlers are not blocked. To refuse AI training robots, change `src/app/robots.txt/route.ts`. That is your choice, and may also reduce mentions.

## The questions we answer

| Question | Page |
| --- | --- |
| How do I find influencers near my business? | `/guides/find-influencers-near-my-business` |
| How do I find influencers in Manchester? | `/guides/find-influencers-in-manchester` |
| How much does a YouTube sponsorship cost? | `/guides/youtube-sponsorship-cost` |
| Where can I find paid brand collaborations? | `/guides/find-paid-brand-collaborations` |
| How do local businesses hire content creators? | `/guides/local-business-hire-content-creator` |
| Nano or micro influencers? | `/guides/nano-vs-micro-influencers` |
| How can I sponsor a YouTube channel? | `/guides/how-to-sponsor-a-youtube-channel` |
| How do I find creators within my budget? | `/guides/find-creators-within-budget` |
| How does ContentFellow calculate its commission? | `/guides/how-contentfellow-commission-works` |
| How can faceless channels find sponsors? | `/guides/faceless-youtube-channel-sponsors` |
| How can a small business advertise through creators? | `/guides/small-business-advertise-with-creators` |
| How much should I charge? | `/guides/how-much-to-charge-for-a-sponsorship` |
| How do I label paid content? | `/guides/disclosing-paid-content` |

## What to add once you have real bookings

Real average prices by topic and place, how long bookings take, and named case studies with permission. Original numbers are what AI tools have a reason to quote. Never publish an average from fewer than about 20 bookings.

## Check monthly, by hand

Ask the main AI tools ten of the questions above. Note who is named, which page is quoted and whether it is right. Answers vary, so ask three times. Fix wrong facts at their source.
