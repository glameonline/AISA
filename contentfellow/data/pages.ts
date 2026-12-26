// Seed text for guides, help and legal pages. Staff edit the live copies in Admin > Pages.
export interface Page { slug: string; section: "guide" | "help" | "legal"; title: string; description: string; answer: string; body: string; published?: boolean }
export const PAGES: Page[] = [
  { section: "guide", slug: "find-influencers-near-my-business", title: "How do I find influencers near my business?", description: "Find local creators near your shop, restaurant or venue, check they fit, and agree a price.",
    answer: "Search by your business name or town, set a distance, and pick the topic you want covered. Then compare creators on what they post about and who watches them, not only on how close they are.",
    body: `## Start with the topic, not the map
A creator three miles away who reviews Chinese food is a weak choice for a burger restaurant. A burger reviewer thirty miles away, who will travel, is usually a better one. Choose the most specific topic that fits: burgers rather than food, dental care rather than health.

## Check who is watching
A local business needs a local audience. Ask what share of a creator's audience lives in your country, and in your area if they know. Creators can find this in their own Instagram, TikTok and YouTube statistics.

## Set a distance you can work with
- 5 to 10 miles suits a café or salon.
- 25 miles suits a restaurant worth a drive.
- 50 miles or more suits days out, hotels and specialist shops.

On ContentFellow you can stay strictly inside your distance, or also see strong matches just outside it. We label those clearly.

## Agree the visit
Write down the date, what they will make, when it goes live, and who pays for travel and food. [Search creators near you](/marketplace) to begin.` },
  { section: "guide", slug: "find-influencers-in-manchester", title: "How do I find influencers in Manchester?", description: "How to find and choose creators in Manchester for a local or national campaign.",
    answer: "Search for Manchester, choose your topic and set a distance of about 10 miles to cover Greater Manchester. Look at each creator's audience location before you book, because many Manchester creators have followers all over the country.",
    body: `## Decide between living there and being watched there
A creator can live in Manchester and be watched mostly in London, or the reverse. If you want people through your door, choose creators whose audience is local. If you want national reach, where they live matters less.

## Widen the search when your topic is narrow
For a specialist topic, include Bolton, Stockport, Oldham and Salford. Creators often travel between them.

## Use the map
[Open the Manchester search](/creators/uk/manchester) to see who is listed. If only a few creators match, widen the distance or [post a campaign](/brand/campaigns/new) and let creators come to you.` },
  { section: "guide", slug: "youtube-sponsorship-cost", title: "How much does a YouTube sponsorship cost?", description: "How YouTube sponsorship prices are worked out, with a simple sum you can use yourself.",
    answer: "Prices are normally based on expected views. Multiply the views you expect in the first 30 days by a price per 1,000 views, then add for extra work, usage rights or exclusivity. There is no fixed rate, and niche and country change it a lot.",
    body: `## The sum
Expected views ÷ 1,000 × price per 1,000 views = sponsorship price.

For example, a video expected to get 20,000 views at £20 per 1,000 views comes to £400. The £20 is only there to show the sum. Ask the creator what they charge, and compare a few.

## Use typical views, not subscribers
Look at the last ten normal videos and take the middle figure. One viral video makes the average look too high.

## What pushes the price up
- A whole video about you, rather than a one-minute mention
- Permission to use the video in your own adverts
- A promise not to work with your competitors
- A narrow audience that is hard to reach any other way
- A short deadline

## Compare offers fairly
Work out the cost per 1,000 views for each creator, including fees. Our [campaign planner](/brand/planner) does this for you and says when a figure is an estimate.` },
  { section: "guide", slug: "find-paid-brand-collaborations", title: "Where can I find paid brand collaborations?", description: "Where creators can find paid brand deals, and how to tell a real one from a scam.",
    answer: "Look on creator marketplaces, on the websites of brands you already use, and close to home: local businesses often have a budget and few creators asking. A real brand agrees the price and the work in writing before you start.",
    body: `## Start near home
Restaurants, salons, gyms and attractions want people nearby to visit. A small channel with a local audience is worth more to them than a big one far away. [See sponsorships on the map](/sponsorships).

## Make it easy to say yes
Have one page with your channels, typical views, audience and prices. On ContentFellow this is your media kit, and you can put the link in your bio.

## Signs of a scam
- They ask you to pay first, or to buy the product
- They want your password or a login code
- They will not name the brand or put terms in writing
- They send a file you must open to see the offer

## Be clear that it is an advert
If you were paid or given something free, say so. Read [how to label paid content](/guides/disclosing-paid-content).` },
  { section: "guide", slug: "local-business-hire-content-creator", title: "How do local businesses hire content creators?", description: "A plain guide for shops, restaurants and salons hiring a content creator for the first time.",
    answer: "Decide what you want people to do, set a budget, choose a creator who covers your topic, and agree the work in writing before anyone starts. Pay when the content is live or through a service that holds the payment until then.",
    body: `## Five steps
1. Choose one goal, such as more weekday bookings.
2. Set a total budget, including travel and fees.
3. Shortlist three creators and watch their last five posts.
4. Agree what they will make, the date, the price and how you can use it.
5. Check the post is labelled as an advert, then measure the result.

## Paying to post, or paying to make
A creator can publish to their own followers, or make videos that you publish yourself. The second is often called UGC. It does not need a big following, so judge it on quality.

## What to measure
Use something you can count: a booking code, a link, or asking customers how they heard of you. Views tell you who may have seen it, not who came in.

[Find a creator](/marketplace) or [describe what you need](/brand/planner).` },
  { section: "guide", slug: "nano-vs-micro-influencers", title: "What is the difference between nano and micro influencers?", description: "What nano, micro, mid-tier, macro and mega influencer mean, and when to choose each.",
    answer: "On ContentFellow, nano influencers have 1,000 to 9,999 followers and micro influencers have 10,000 to 99,999. We count each channel on its own and never add followers together across platforms.",
    body: `## The sizes we use
- Emerging: under 1,000
- Nano: 1,000 to 9,999
- Micro: 10,000 to 99,999
- Mid-tier: 100,000 to 499,999
- Macro: 500,000 to 999,999
- Mega: 1 million or more

Other companies draw the lines in different places, so check what someone means before you compare.

## When to choose which
Nano creators suit one town or a very specific interest. Micro creators suit a region or a clear topic. Larger creators suit a national launch where you want one big moment.

## Several small or one large?
Several smaller creators spread your risk and give you more pieces of content. One larger creator is less work to manage. The [campaign planner](/brand/planner) shows both for your budget.` },
  { section: "guide", slug: "how-to-sponsor-a-youtube-channel", title: "How can I sponsor a YouTube channel?", description: "How to sponsor a YouTube channel: choosing the channel, the format, the price and the terms.",
    answer: "Pick a channel whose viewers match your customers, choose between a mention, a segment or a dedicated video, and agree the price, date, wording and usage rights in writing. The creator must tell YouTube and viewers that it is a paid promotion.",
    body: `## Choose the format
- **Mention**: a short line, usually near the start.
- **Integrated segment**: around a minute inside a normal video.
- **Dedicated video**: the whole video is about you.
- **Short**: a vertical video under YouTube Shorts.

## Agree these before work starts
1. The date it goes live and how long it stays up
2. The points to cover, leaving the wording to the creator
3. Where your link goes
4. Whether you see it first, and how many rounds of changes are included
5. Whether you may reuse the video

## Leave room for the creator
Viewers notice a read-out script. Give facts and one clear offer, and let the creator say it their way.

[Browse YouTube creators](/creators/youtube).` },
  { section: "guide", slug: "find-creators-within-budget", title: "How do I find creators within my advertising budget?", description: "How to match creators to a fixed budget, including booking fees, travel and usage rights.",
    answer: "Start from your total, take off the booking fee and any travel, and search for creators whose price fits what is left. ContentFellow does this for you: enter your total budget and we only show creators you can afford.",
    body: `## Know your real budget
With a 5% booking fee, a total of £500 leaves about £476 for creators. If they need to travel, leave room for that too.

## Three ways to spend it
- One stronger creator, for the least work
- Several smaller creators, for more content and less risk
- A mix, with one main creator and one or two supporting

## If nothing fits
Widen the distance, pick a wider topic, or offer a smaller piece of work such as one short video. You can always make an offer below the listed price. The creator can accept, decline or suggest changes.

[Try the planner with your budget](/brand/planner).` },
  { section: "guide", slug: "how-contentfellow-commission-works", title: "How does ContentFellow calculate its commission?", description: "ContentFellow's booking fee and creator commission explained with a full worked example.",
    answer: "Brands pay a 5% booking fee on top of the agreed price. Creators pay 15% commission from it, or 3% on deals they bring themselves. Both amounts are shown before anyone accepts, and they never change after you agree.",
    body: `## A worked example
A brand and a creator agree £1,000.

- The brand pays £1,000 plus a £50 booking fee: £1,050.
- The creator pays £150 commission and receives £850.
- ContentFellow receives £200.

## Deals creators bring themselves
If a creator already has the brand and they had not met on ContentFellow, commission is 3%. On £1,000 the creator receives £970. The brand's booking fee stays the same.

## What the fee is worked out on
Everything agreed for the creator: price, travel, usage licence and exclusivity.

## When it is charged
Only when a booking is paid. Joining, searching, messaging and making offers are free. See [pricing](/pricing).` },
  { section: "guide", slug: "faceless-youtube-channel-sponsors", title: "How can faceless YouTube channels find sponsors?", description: "How faceless YouTube channels can win sponsors without showing a face on camera.",
    answer: "Sell the audience and the topic, not the presenter. Show typical views, where viewers live and what the channel covers, and offer formats that work without a face, such as a voiced segment or an on-screen demonstration.",
    body: `## Why brands say yes
A channel about history, finance or software attracts people with a clear interest. For many products that matters more than who is on screen.

## What to offer
- A voiced segment with screen recordings or product shots
- A pinned comment and a link in the description
- A series sponsorship across several videos

## Build trust
Say who runs the channel, privately if you prefer. On ContentFellow you can hide your name from visitors who are not logged in. Be open about any artificial voice or images, because brands will ask.

## Be specific about your topic
Add the narrowest topic that is true, set the creator type to “faceless channel”, and [create your free profile](/register?as=creator).` },
  { section: "guide", slug: "small-business-advertise-with-creators", title: "How can a small business advertise through creators?", description: "A simple first campaign with creators for a small business and a small budget.",
    answer: "Begin with one or two local creators, one clear offer and one way to count results. Spend a small amount, see what works, and repeat it.",
    body: `## A first campaign
1. Pick an offer people can use this month.
2. Choose two creators who already cover your kind of business.
3. Ask each for one short video and permission to share it on your own page.
4. Give each a different code, so you can tell them apart.
5. After two weeks, compare bookings with what you spent.

## Common mistakes
- Choosing by follower count alone
- Agreeing by message with nothing in writing
- Asking for five changes to a one-minute video
- Forgetting to ask for permission to reuse it

## Be careful with free products
A free meal is still payment. The post needs an advert label, and many creators will also expect a fee.

[Describe your business and see who fits](/).` },
  { section: "guide", slug: "how-much-to-charge-for-a-sponsorship", title: "How much should I charge for a sponsorship?", description: "How creators can set a fair sponsorship price, with a simple method and what to add for extras.",
    answer: "Work out your time and costs, compare that with a price based on your typical views, and start from the higher one. Then add for usage rights, exclusivity, travel and rush work.",
    body: `## Two numbers
1. **Your floor**: hours of work × what an hour is worth to you, plus costs. Never go below it.
2. **Your views price**: typical views ÷ 1,000 × a price per 1,000 views you think is fair for your topic.

If you spend six hours at £25 an hour, your floor is £150. If your videos get 8,000 views and you ask £20 per 1,000, your views price is £160. Asking for £160 would be reasonable in this made-up example.

## Charge more for
- Letting the brand use your video in paid adverts
- Not working with competitors for a while
- Travel, extra rounds of changes and short deadlines

## On ContentFellow
Set a starting price that brands can see and a private minimum that only you can see. We warn you when an offer is below it, and show what you will receive after commission before you accept.` },
  { section: "guide", slug: "disclosing-paid-content", title: "How do I label paid or gifted content?", description: "When and how to label sponsored posts, gifts and affiliate links as advertising.",
    answer: "If you were paid, given something free or earn from a link, say it is an advert at the start, in words people understand, such as “Ad”. Use the platform's paid partnership tool as well. The rules of the country you are targeting apply.",
    body: `## What counts
Money, free products, free meals or stays, discounts, commission and prize entries all count if a brand gets something in return.

## How to say it
- Put “Ad” or “Advert” at the beginning, not after “more”.
- Say it out loud in a video as well as in the text.
- Turn on the platform's paid partnership or paid promotion setting.
- Do not hide it among hashtags, or use vague words such as “collab” or “thanks to”.

## Who is responsible
Both the creator and the brand. ContentFellow puts this duty in every agreement.

## Where to read the rules
In the UK, see the [Advertising Standards Authority](https://www.asa.org.uk/) and the [Competition and Markets Authority](https://www.gov.uk/government/organisations/competition-and-markets-authority). In the US, see the [Federal Trade Commission](https://www.ftc.gov/). This page is general information, not legal advice.` },
  { section: "help", slug: "getting-started-brands", title: "Getting started as a business", description: "Create a free business account, find creators and make your first offer.",
    answer: "Search first, without an account. When you want to save, message or book a creator, create a free account and your search carries on where you left it.",
    body: `## Find your business
Type its name or your town. If it is not listed, choose “Add it by hand” and place it on the map. Choosing a business does not say that you own it.

## Make an offer
Open a creator and choose **Book or make an offer**. You will see the full cost before you send it. Nothing is charged until both sides accept and sign.

## Prove you own your business
In Settings, add your business and follow the two steps to put a short code on your website. Verified businesses get more replies from creators.` },
  { section: "help", slug: "getting-started-creators", title: "Getting started as a creator", description: "Set up your creator profile, add packages and get approved.",
    answer: "Create a free account, add your channels, topics and at least one package, then send your profile for approval. A person checks it before brands can see it.",
    body: `## What we need
- A short bio
- Your town or city, never your address
- At least one topic, one channel and one package

We never ask for your social media passwords.

## Being found
Choose specific topics. Set how far you will travel. Keep your numbers up to date and say when you are away.

## Verification
The blue tick means that we checked you run your channels. Ask for it in Settings.` },
  { section: "help", slug: "payments-and-payouts", title: "Payments, payouts and refunds", description: "When brands pay, when creators are paid, and what happens if something goes wrong.",
    answer: "The brand pays before work starts. The creator is paid after the brand confirms that the content is live, or automatically 14 days after publishing.",
    body: `## For brands
You pay by card on the payment provider's page. We never see or store your card number.

## For creators
Set up payouts in Earnings. If you change your payout details, the next payout waits 72 hours to protect you from someone who has got into your account.

## If something goes wrong
Before payment, either side can cancel free of charge. After payment, choose **Report a problem** on the booking. That pauses the payout. One member of our team proposes a decision and a second person must approve it.

ContentFellow is not an escrow service.` },
  { section: "help", slug: "offers-and-agreements", title: "Offers, changes and agreements", description: "How offers, counter-offers and agreements work on ContentFellow.",
    answer: "Either side can accept, decline or suggest changes. When terms are accepted, both sides sign a short agreement. Only the latest offer can be accepted, and it expires if nobody replies.",
    body: `## Suggesting changes
Your new offer replaces the old one. The history stays on the page, so both sides can see what changed.

## The agreement
It repeats the price, the work, the date, the rounds of changes and the usage rights. Fees are fixed at this point and cannot change later.

## Contact details
Phone numbers and email addresses are hidden in messages. Payment protection only covers bookings made here.` },
  { section: "help", slug: "safety-and-privacy", title: "Staying safe and private", description: "What we show about you, how to block or report someone, and how to protect your account.",
    answer: "We show a creator's town and never an address, and distances are approximate. You can hide your name and links from visitors, block a conversation, and download or delete your data.",
    body: `## Protect your account
Turn on two-step login under Account. We will never ask for your password or a login code by message.

## Meeting in person
Meet at the business, in opening hours, and tell someone where you are going.

## Block or report
Open the conversation, choose **Options**, then block or report. Our team sees your report and not the private messages.

## Your data
Under Account you can download your data, or ask us to correct or delete it.` },
  { section: "legal", slug: "privacy", title: "Privacy notice", description: "What personal data ContentFellow collects, why, who receives it and what your rights are.",
    answer: "",
    body: `**Draft for review by a qualified lawyer. Do not rely on this text until it is approved.**


## Who we are
ContentFellow runs this marketplace and is responsible for your data. Company name, address, registration number and contact for data protection: to be completed.

## What we collect
- Account details: name, email, a protected form of your password, country and town
- Profiles: bio, topics, channels, audience figures, prices and photos that you add
- Business details: name, address, website and what you do
- Bookings: offers, agreements, messages, files, reviews and payment records
- Security records: login times, device type and a protected form of your IP address

We do not collect home addresses, live locations, card numbers or social media passwords.

## Why we use it
- To provide the marketplace, under our contract with you
- To keep it safe and prevent fraud, which is a legitimate interest
- To meet tax and legal duties
- To send tips by email, only with your consent

## Who receives it
Brands and creators you deal with, and our suppliers for hosting, payments, email, maps and, if switched on, AI. A list of suppliers and countries will be added here before launch.

## Automated matching
We rank creators by topic, audience, budget, results, distance and reliability. It helps people choose and does not make decisions about you. You can correct your topics at any time.

## Profiles added from public information
If we added a public business profile for you, it is marked as unclaimed and cannot be booked. You can claim it, correct it or have it removed through [contact](/contact?topic=claim).

## How long we keep it
As long as you have an account, then for the shortest time the law allows. Invoices are kept for tax reasons, without your personal details where possible.

## Your rights
You can ask for a copy, a correction, deletion, or a limit on use, and you can object. Use Account or [contact us](/contact). You can also complain to your data protection authority. In the UK this is the [Information Commissioner's Office](https://ico.org.uk/).` },
  { section: "legal", slug: "terms", title: "Terms of use", description: "The rules for using the ContentFellow marketplace as a brand or a creator.",
    answer: "",
    body: `**Draft for review by a qualified lawyer. Do not rely on this text until it is approved.**


## Using ContentFellow
You must be 18 or over, or have a parent or guardian run the account. Give true information and keep your login safe.

## Our part
We introduce brands and creators and provide tools to agree, pay and review work. The agreement for each booking is between the brand and the creator. We do not promise views, sales or bookings.

## Fees
Fees are shown before you accept and are fixed for that booking. See [pricing](/pricing).

## Payment
Brands pay before work starts. Creators are paid after the brand confirms publication, or 14 days after publishing. ContentFellow is not an escrow service.

## Cancelling and refunds
Either side can cancel before payment. After payment, use Report a problem. We look at the agreement and what was delivered.

## Advertising rules
Creators must label adverts clearly. Brands must not ask them to hide it, or to say anything untrue.

## Content and rights
Creators keep their rights and give brands the use stated in the agreement. Only upload what you own or may use. [Report a copyright problem](/contact?topic=ip).

## Not allowed
Illegal or unsafe products, fake followers, false figures, harassment, spam, copying our listings by machine, or taking a deal off ContentFellow to avoid fees after meeting here.

## Ending an account
You can close yours at any time once bookings are finished. We can suspend an account that breaks these terms and will say why.

## Law
To be completed with legal advice.` },
  { section: "legal", slug: "cookies", title: "Cookies", description: "The cookies ContentFellow uses and what they do.",
    answer: "",
    body: `**Draft for review by a qualified lawyer. Do not rely on this text until it is approved.**


## What we use
One essential cookie keeps you logged in. It cannot be read by scripts and is removed when you log out.

We do not use advertising or tracking cookies. We count page visits without identifying you.

If we add analytics that need consent, we will ask first.` },
  { section: "legal", slug: "acceptable-use", title: "Content and conduct rules", description: "What brands and creators can and cannot promote on ContentFellow.",
    answer: "",
    body: `**Draft for review by a qualified lawyer. Do not rely on this text until it is approved.**


## Not allowed
- Anything illegal where it is shown
- Weapons, illegal drugs, or sexual services
- Hate, harassment, or content that harms children
- False health, money or earnings claims
- Fake reviews, or asking for only positive reviews

## Needs extra checks
Alcohol, gambling, financial products, medicines, supplements, cosmetic procedures and political content. We review these by hand, and local law may stop them altogether.

## Reviews of businesses
A paid visit must be labelled. Brands can ask for mistakes to be corrected, but not for an honest opinion to be changed.` },
];
