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
