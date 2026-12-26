# AI

**Everything works with AI off, which is the default.** Rules always answer first. AI can only improve three things:

| Job | Without AI | With AI |
| --- | --- | --- |
| Work out what a business does | Keywords in the name, category and description | Reads the same text for meaning |
| Work out a creator's topics | Keywords in the profile and video titles | Same, only when the creator has not chosen topics |
| Turn a sentence into a search | Pattern rules for place, budget, topic, distance | Handles unusual wording |

Matching scores, prices, fees and reasons are never written by AI. So the reasons cannot make things up.

## Switch it on

```
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=…
AI_MODEL=claude-opus-5-6     # default. claude-haiku-5-5 costs far less
AI_MONTHLY_BUDGET_USD=25
```

`AI_PROVIDER=openai` also works and needs `AI_MODEL` set. Another provider needs one function in `src/lib/ai.ts`. Claude Opus 5.6 requires 30-day data retention by Anthropic: mention it in your privacy notice.

No live model has been called yet. Before switching on, try 50 real businesses with AI off and on, and compare. Switch on only if it is clearly better.

## Safety

- Text from people and websites is marked as data, with an instruction to ignore commands inside it.
- Answers must fit a fixed form and only known topics count. Anything else is thrown away.
- AI has no tools, no database access and no way to act.
- Emails, phone numbers, messages, budgets and payment details are not sent. Business and creator descriptions are, so a person could type personal details there.
- Slow (20 seconds), wrong, over budget or down: the rules' answer is used and the person sees no error.

Admin > Integrations shows calls, errors and estimated cost. Costs are in OPERATING_COSTS.md.
