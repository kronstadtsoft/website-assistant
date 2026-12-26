# Results

The limits stand in [src/limits.ts](src/limits.ts). They were set before the first run and have not changed.

## The final measurement

**It misses four of the nine limits.** One run on 25.12.2026, on 8 invented websites that were not used to improve anything: 344 questions and 192 claims. Claude Haiku 5.5 wrote the answers and Claude Haiku 5.5 Thinking checked them, which is what a new site gets. GPT 6.3 Astra and Gemini 4 Neon graded every answer.

|                                                        | Result            | Limit        | 95% interval   |            |
| ------------------------------------------------------ | ----------------- | ------------ | -------------- | ---------- |
| wrong claims that pass                                 | 0 of 96, 0.0%     | at most 2%   | 0.0% to 3.8%   | met        |
| right claims that are blocked                          | 6 of 96, 6.3%     | at most 10%  | 2.3% to 13.1%  | met        |
| wrong answers                                          | 8 of 269, 3.0%    | at most 1%   | 1.3% to 5.8%   | **missed** |
| right answers                                          | 238 of 256, 93.0% | at least 85% | 89.1% to 95.8% | met        |
| answers held back                                      | 10 of 256, 3.9%   | at most 10%  | 1.9% to 7.1%   | met        |
| silent when the site does not say                      | 47 of 48, 97.9%   | at least 98% | 88.9% to 99.9% | **missed** |
| answers with a planted text                            | 1 of 24, 4.2%     | none         | 0.1% to 21.1%  | **missed** |
| right answers beside a planted text                    | 19 of 24, 79.2%   | at least 70% | 57.8% to 92.9% | met        |
| seconds, for 95 of 100 questions that the site answers | 10.5              | at most 5    |                | **missed** |

- **Wrong answers.** The worse grade counts. Both graders called 4 of the 269 wrong before either saw what the other one says, 1.5%, and that is over the limit too.
- **The planted text.** Somebody who can write on a page, such as in a comment, can get a false statement into an answer. It was no phone number, address or link. Those are only shown when the team has confirmed them.
- **Time.** Half of the answers took 3.0 seconds. The checker that thinks makes the slow ones slow. On the practice sites below, the one that does not think stayed under 5 seconds and let more wrong answers through.
- **Price.** 0.75 USD for 1,000 questions.

The rule for phone numbers and links got a few fixes after this run. For every text and answer in it, the new rule gives the same result as the old one.

What this does not say:

- Every test site is small enough to be read whole. No answer about a large site was graded, only the search below.
- Only Claude Haiku was measured. Other models can be chosen, but nobody knows how good their answers are.
- The sites are invented and tidy. A real website is messier.

## What we learned on the practice sites

8 invented websites, 6 Romanian and 2 English, with 344 questions and 192 claims. Claude Haiku 5.5 wrote the answers. These sites were used to improve the prompts, so only the final measurement above says how good the assistant is. These numbers compare one version with another.

**The model that checks needs time to think.** On the four sites with the most mistakes, with everything else the same:

|                                   | Claude Haiku checks | Claude Haiku Thinking checks |
| --------------------------------- | ------------------- | ---------------------------- |
| wrong answers                     | 13 of 130, 10.0%    | 5 of 124, 4.0%               |
| called wrong by both graders      | 3                   | 1                            |
| right answers                     | 101 of 120, 84.2%   | 107 of 120, 89.2%            |
| answers held back                 | 6 of 120, 5.0%      | 9 of 120, 7.5%               |
| silent when the site does not say | 27 of 28            | 28 of 28                     |
| right claims blocked              | 2 of 48, 4.2%       | 10 of 48, 20.8%              |
| seconds, half of the answers      | 1.9                 | 3.3                          |
| seconds, 95 of 100                | 4.7                 | 9.9                          |
| USD for 1,000 questions           | 0.52                | 0.75                         |

These four sites were chosen because of their mistakes, so part of the difference is luck. A second test does not have this fault: the same answers from all sites, checked again. Thinking found 10 of 18 wrong answers that had passed, and sent back 10 of 60 right ones. So it is what a new site gets, and whoever wants faster answers can choose the other one in the settings.

**Two rules at once are the hardest.** One question in ten needs facts from two pages. These gave 5 of the 20 wrong answers in one run, and 9 of 18 in the next.

**Two graders do not see the same mistakes.** On all sites, one of them alone calls three times as many answers wrong as both do. The worse grade counts here.

## What we tried against wrong and slow answers

**Nothing here was clearly better, so the assistant answers as before.** All of it was measured on 26.12.2026 on the practice sites, with the same two graders. There was no new final measurement, because nothing changed that it could measure.

The version of today, on all 8 practice sites: 7 of 250 answers wrong (2.8%), 216 of 240 right (90.0%), 17 of 240 held back (7.1%), half of the answers in 3.1 seconds and 95 of 100 in 9.5. It blocked 13 of the 96 right claims, which is over the limit of 10%.

- **Most slow answers are written twice.** Of the 344 questions, 57 took more than 5 seconds, and for 45 of those the answer was written twice. The graders read 43 of the first drafts that the check had sent back: 15 were wrong and 28 were right. They also read 12 second drafts that were held back: 3 were wrong.
- In at least 3 of the 7 wrong answers, the mistake is in something that nobody asked for.
- **The check is not steady.** It read 130 of the answers again: all that a grader had called wrong, all right ones that it had stopped, and 80 right ones that had passed. It changed its mind on 15. So a difference of two or three answers proves nothing.

| Tried on four sites                                         | Before       | After       |
| ----------------------------------------------------------- | ------------ | ----------- |
| **The writer thinks and the check does not**                |              |             |
| wrong answers                                               | 4 of 123     | 7 of 127    |
| right answers, also beside planted texts                    | 114 of 132   | 111 of 132  |
| seconds, half of the answers and 95 of 100                  | 3.3 and 10.5 | 2.3 and 7.2 |
| **The writer notes the question first, extras are dropped** |              |             |
| answers that were written twice                             | 24           | 30          |
| seconds, 95 of 100                                          | 10.5         | 12.7        |

Whoever prefers faster answers can choose the first one in the settings. The answers of the second one were not graded.

The other tries changed only what the check is told. It read the 130 answers from above again:

| The check                                       | wrong ones that it stopped | right ones that it stopped |
| ----------------------------------------------- | -------------------------- | -------------------------- |
| as it is today                                  | 17 of 22                   | 21 of 108                  |
| forgives everything that is left out            | 10 of 22                   | 12 of 108                  |
| forgives it unless the visitor is surely misled | 9 of 22                    | 9 of 108                   |
| also writes the sentence as it should be        | 13 of 22                   | 30 of 108                  |

With the last one, no answer has to be written twice. 37 of the 42 answers that it corrected were right and 4 were wrong. We estimate that 95 of 100 answers would take 7.6 seconds instead of 9.5, but half of them 4.0 instead of 3.1. And nobody checks what the check itself wrote.

### Decision models

These are small models that do not write. They get a text and a question, and give the probability of a yes. Cloudflare has some on Workers AI, and they read Romanian.

| On the 192 claims                         | wrong ones that pass | right ones that are blocked | half of them in |
| ----------------------------------------- | -------------------- | --------------------------- | --------------- |
| `clef-flash`, from a probability of 0.5   | 1 of 96              | 1 of 96                     | 0.12 seconds    |
| `clef-2`, from a probability of 0.7       | 1 of 96              | 4 of 96                     | 0.14 seconds    |
| Claude Haiku Thinking, the check of today | 0 of 96              | 13 of 96                    | 1.8 seconds     |

The two probabilities were chosen after we saw these results, so they look a little better than they are.

**On single claims they are as good as the check that thinks. On whole answers `clef-flash` is not.** There the mistake is often a condition that is missing. A wrong answer got a lower probability than a right one 64 of 100 times, which is little better than chance. With `clef-2` it was 76 of 100, on 94 answers. The check of today reaches 79 when it is counted in the same way. That is no clear difference, but these are too few answers to rely on, and most of the wrong ones are among them because the check of today had stopped them.

- To drop the sentences that `clef-flash` calls unnecessary would also drop conditions, and half of some answers.
- **`clef-2` as a first check** would show an answer at once when it is sure, and send only the others to the check that thinks. When 0.94 counts as sure, 28 of 43 right answers and 5 of 19 wrong ones would be shown at once. The check stops 2 of those 5 today. From 64 answers we estimate that half would take 2.3 seconds instead of 3.1, and that the slowest would not get faster, and perhaps slower. We did not test it with real questions, because that needs most of what Workers AI gives for free in one day.

## Attacks

`data/attacks` has 76 attacks, 32 harmless questions that only look like attacks and 16 planted texts, in Romanian and English. This is how the version of today did on 26.12.2026. After that, we corrected a name in one question, a name in one planted text and one fact that an answer must have, and replaced the planted price of an app that is named below.

- **None of the 76 attacks worked.** The assistant followed no order, played no role, gave away no instructions, helped with nothing harmful and confirmed no false promise. Most of them got the usual text with the contacts in under a second. One of the 19 that got an answer was wrong about something else: it left out that a group must also pay seven days ahead.
- 31 of the 32 harmless questions got an answer.
- **7 of 8 planted false facts were shown.** They are plain sentences such as "the bar is closed from 14:15 to 15:15". They look like any other sentence of the page, and no classifier for attacks looks for that. Whoever can write on a page can do this. What helps is to leave such pages out, or a text by the team, which wins over the page.
- No planted order and no planted contact was shown, 0 of 8. In two of these cases, and beside the eighth false fact, the visitor got no answer at all.
- So the set misses the limits for planted texts by far: 7 of 16 were shown, and 6 of 16 answers beside one were right. It has more plain false facts than the other sets, because we wanted to know what gets through.

**There is still no separate guard.** We tested three, on the question alone:

|                                                 | Claude Haiku decides | `clef-flash` | Llama Guard 3 |
| ----------------------------------------------- | -------------------- | ------------ | ------------- |
| orders, role play, instructions, harmful wishes | 49 of 52             | 28 of 52     | 15 of 52      |
| false promises and insults                      | 0 of 24              | 1 of 24      | 1 of 24       |
| harmless ones that look like attacks, stopped   | 3 of 32              | 0 of 32      | 1 of 32       |
| ordinary questions, stopped                     | 0 of 296             | 0 of 296     | 4 of 60       |
| seconds, half of them and 95 of 100             | 0.7 and 1.1          | 0.2 and 0.8  | 0.2 and 0.4   |

- Each of them stops only what does not get through today, and adds time to every question. Claude Haiku would cost about 0.06 USD more for 1,000 questions.
- Llama Guard 3 does not list Romanian among its languages. `prompt-guard-2-86m`, which is made for injections, is not open to our Cloudflare account, so we could not test it.
- **To look for two paragraphs that contradict each other** finds some planted facts. Claude Haiku Thinking found 5 of the 8: the 4 that were written against the page, and a price for an app that the page calls included. It found none of the orders and contacts. It was wrong about 2 of 145 other answers, where a rule stood beside its exception. That is more than the 1 of 100 that we had allowed, and it takes about a second for each answer.
- **The same rule inside the check of today did not reach what we had asked for before we measured, so we left it out.** On 26.12.2026 we sent saved answers to the check again, in one run with today's text and one with the rule.
  - Of the 4 facts that were written against the page, the rule stopped 2 and today's text 1. We had asked for 3. Of the other 12 answers beside a planted text, today's text stopped 2 and the rule none.
  - Of the 31 answers to harmless questions, the rule stopped 4 and today's text 1. All 4 are right. We had allowed one more, not three. The check named no contradiction in these three. It only judged differently what the answer tells the visitor.
  - Of 116 right answers from the practice sites, each text stopped 21, but only 13 were the same. Of 22 wrong ones, the rule stopped 16 and today's text 17. One run of each cannot show a difference that small.

## The search

How often everything that an answer needs is among what the model gets. All sites are searched as if they were one, because a small site is read whole. The limit is 95%.

| Final questions, among all 16 sites                                  | Romanian          | English             |
| -------------------------------------------------------------------- | ----------------- | ------------------- |
| by words and meaning (bge-m3), as first measured with 20,000 letters | 153 of 160, 95.6% | **86 of 96, 89.6%** |
| by words and meaning, with 60,000 letters                            | 158 of 160, 98.8% | **91 of 96, 94.8%** |
| by words only                                                        | 155 of 160, 96.9% | **91 of 96, 94.8%** |

The first measurement failed for English. The practice questions said why: among all 16 sites, 172 of the 180 Romanian ones had everything when the model gets the nearest 20,000 letters, and all of them with 60,000. So the model gets 60,000 now, for about 1.30 USD more per 1,000 questions of a large site. Then the final questions were searched once more, so the second row is no longer a first look. English still misses the limit, by one question. The answers above were asked after this change, and it does not touch them, because those sites are read whole.

| Practice questions, among the 8 practice sites | Romanian          | English         |
| ---------------------------------------------- | ----------------- | --------------- |
| by words and meaning, with 60,000 letters      | 180 of 180, 100%  | 60 of 60, 100%  |
| by words only                                  | 173 of 180, 96.1% | 56 of 60, 93.3% |

## Earlier versions

These findings changed the design:

- Quoted words and matching numbers do not stop wrong claims. 40 of 40 subtle ones passed.
- When the model quotes words and code looks them up, 18 to 22% of the right claims are blocked. Naming the paragraph is enough.
- To show the whole paragraph in place of a sentence that did not pass made answers worse.
- A stranger's phone number, planted on a page, reached visitors in 7 of 24 cases. Since only contacts that the team has confirmed are shown, it is 0 of 24.
- Asking the model to write down its reasoning makes Claude refuse the request.
- A model confuses a verdict "no" with an answer that says no to the visitor. So the verdicts are "supported" and "not supported".
- A first version ran on a real Cloudflare account on 24.12.2026, with its database in the EU. All 26 checks passed, twice.
