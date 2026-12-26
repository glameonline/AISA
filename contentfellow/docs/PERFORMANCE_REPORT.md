# Speed report

Measured 26 December 2026 with `node scripts/perf.mjs`: a phone size, slow 4G and a processor slowed 4 times, middle of 3 runs. **This is a laboratory test.** Real visitors, map tiles and distance to the server will add time. Check Search Console and real-user figures after launch.

| Page | Main content seen (target 2.5 s) | Movement (target 0.1) | Answer to a tap (target 200 ms) | Sent |
| --- | ---: | ---: | ---: | ---: |
| Home | 1.01 s | 0 | 32 ms | 246 KB |
| Find creators | 0.98 s | 0 | 32 ms | 259 KB |
| Creator profile | 1.04 s | 0 | 32 ms | 238 KB |
| City page | 1.05 s | 0 | 32 ms | 241 KB |
| Guide | 1.03 s | 0 | 32 ms | 221 KB |
| Pricing | 1.04 s | 0 | 32 ms | 225 KB |
| Sign up | 1.00 s | 0 | 40 ms | 229 KB |

The network-blocked test machine could not load OpenFreeMap, so these figures use the bundled map outline.

## Search with 100,056 creators

One 4-core machine that also ran the database.

| Search | Before | After tuning |
| --- | ---: | ---: |
| London, 10 miles, burgers | 0.82 s | 0.75 s |
| London, 25 miles | 0.51 s | 0.58 s |
| World, burgers | 3.53 s | 0.70 s |
| World, everything | 3.45 s | 0.10 s |
| UK, YouTube | 0.25 s | 0.12 s |

## How it stays fast

- Pages arrive ready-made from the server. The map loads after the text.
- One font, never swapped in while you read.
- Lists show 12 at a time, pins are grouped.
- Emails, reports and payouts run in the worker.

## Not measured

Many people at once, real phones, far-away countries. Run a load test on staging before a big campaign.
