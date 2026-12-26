# Architecture

An open source AI assistant for any website. It answers visitors only from the pages of that website and from texts that its staff published, and people without technical knowledge run it from a panel. Each customer installs it in their own Cloudflare account, with their own AI key.

This document describes what is built, and why it is so.

## Decisions

| Area            | Decision                                                               | Why                                                                                            |
| --------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Platform        | Cloudflare Workers, no server and no container                         | Nothing to keep running or to patch. The core knows no platform, so another one stays possible |
| Language        | TypeScript everywhere                                                  | The AI model takes seconds, our code milliseconds. A faster language would not be noticed      |
| Workers         | Two: `chat` for visitors, `admin` for staff and the timer              | Each has only the secrets and buckets that it needs. More Workers would only pass requests on  |
| Database        | One: D1 in the EU, or PostgreSQL                                       | One transaction can then hold a whole change, such as an answer with its cost                  |
| Queries         | Our own `sql` template and a driver of a few lines for each database   | One set of queries runs on both databases, and one test suite checks both                      |
| Search          | A small site is read whole. In a larger one, by words and by meaning   | No index to build or to pay for. Words alone find too little in Romanian                       |
| Answers         | Written by a model, then checked sentence by sentence                  | Citations alone let wrong claims through. See [What was tested](#what-was-tested)              |
| Sign-in         | Passkeys, by invitation. Cloudflare Access instead, for who prefers it | No password to steal, forget or reset                                                          |
| Background work | A table of jobs and a timer                                            | Works on any platform. A job goes on after an interruption                                     |
| Licence         | MIT                                                                    | Short and widely known. Everybody may use, change and sell it, and nobody has to ask           |

## Packages

| Package      | What it does                                              | Depends on                                                                                      |
| ------------ | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `core`       | All rules: answers, checks, search, money, people, backup | nothing of ours                                                                                 |
| `database`   | Stores everything, on D1, SQLite and PostgreSQL           | `core`                                                                                          |
| `providers`  | Claude, OpenAI and Mistral, with their prices             | `core`                                                                                          |
| `website`    | Reads the pages of a website: rules, sitemap, main text   | `core`                                                                                          |
| `api`        | HTTP for visitors and staff                               | `core`                                                                                          |
| `identity`   | Who is signed in: passkeys, or Cloudflare Access          | `core`, `api`                                                                                   |
| `embed`      | The script for the site and the chat page                 | `core`, only types, limits and lists                                                            |
| `admin`      | The panel                                                 | `core`, only types, lists and small functions without a database; types of `api` and `identity` |
| `cloudflare` | Puts the others together as two Workers, and the commands | all                                                                                             |
| `e2e`        | What people do, in real browsers                          | all                                                                                             |

`evals` measures how good the answers and the search are. It uses `core`, `providers` and the embedder of `cloudflare`.

**The core imports nothing of a platform.** What it needs from outside is an interface that the outside fulfils:

| Interface                                | Made by                                              |
| ---------------------------------------- | ---------------------------------------------------- |
| `Database`                               | `createDatabase(sql, workspace)`, on a `Sql` driver  |
| `AiProviders`, which gives a `ChatModel` | `createProviders` in `providers`, and the demo model |
| `Embedder`                               | Workers AI, and the demo one                         |
| `WebReader`                              | `createWebReader` in `website`, with Browser Run     |
| `BlobStore`                              | R2                                                   |
| `RateLimiter`                            | Cloudflare's rate limits                             |
| `Notifiers`                              | Cloudflare's Email Service, and a webhook            |
| `Identity`                               | `createPasskeyIdentity`, `createAccessIdentity`      |

An adapter for the database must pass the shared tests in `core/testing/contract`.

## The two Workers

```
 Visitor's page                      Staff browser
   script + chat in an iframe          panel
           │                             │
      chat Worker                   admin Worker, timer
           │                             │
           ├───────── database ──────────┤
           │                             │
           ├── bucket for deletions ─────┤
           │                             └── bucket for backups
       AI provider
```

- Each has its own address. The admin Worker knows the address of the chat from `CHAT_ORIGIN`, for the code that goes on the site. `workers.dev` addresses and preview addresses are off, because Cloudflare Access would not protect them.
- The chat Worker cannot reach the backups. Only the admin Worker has the key that opens them.
- Both have `SECRETS_KEY`, the same one. It opens the AI keys, which staff add in the panel.
- Both can answer a question, with the same code: the chat for visitors, the panel for staff who try one.
- Cloudflare serves the hashed files of both pages by itself, without starting a Worker.
- One installation serves one organisation with one or more sites. Every record carries a workspace.

## A change in the database

`Sql` has two operations. `read` gives one consistent picture. `write` does everything or nothing, as if it were alone. D1 works like that by itself. On PostgreSQL, every write first takes one lock.

**A write says first what must be true for it.** The statement `refuseUnless(condition, reason)` breaks the transaction if the condition is false, and the driver reports the reason. So two people at once can never both be right, and there is no moment between checking and changing.

Every change by staff checks this:

1. The person still has the role, and nothing about their access has changed since the request began.
2. No restore is at work.
3. What they are changing is still as they have seen it. Otherwise they are told that somebody changed it.

The audit entry is part of the same write.

Texts and settings are never overwritten. Each change is a new version with its author, and publishing decides which version is used. Whoever may publish decides about a text as they see it, also when a colleague has written a newer version that is not public.

Removing a person asks only for the first two. It must work at once, whatever a colleague changed about them.

## How an answer is made

1. **Limits** by conversation and by network, and a maximum length.
2. **Masking.** Phone numbers, e-mail addresses, CNP, IBAN and card numbers are replaced before the question is stored or sent to a provider.
3. **The turn begins.** Only one question of a conversation is answered at a time. The same write reads the site, the earlier turns and the public texts.
4. **Search.** The model gets the whole site if that is small, and otherwise the parts that are nearest to the question. See [Search](#search).
5. **Money.** The highest possible cost of the whole answer is held, only if the day and the month stay under their caps. A call whose outcome is unknown costs its highest price. The hold is settled in a write of its own before the answer is stored, so money that was spent counts even if the answer is lost. If a provider bills more than we held, the difference counts too, and the next answer meets the cap.
6. **Writing.** The model writes at most a few sentences, and names for each one the paragraphs that it comes from. Small talk, unknown and off topic get fixed texts.
   If a sentence comes from a text that the staff marked as _word for word_, the whole text takes its place. The model decides only whether that text answers the question.
7. **Phone numbers, addresses, links and accounts of a page are hidden from the models**, unless the staff confirmed them: in the contacts, in a text of their own, or because they belong to the site's own domain. The models see ▮ in their place. Code checks the finished answer by the same rule. So a number that a stranger left on a page never reaches a visitor, also not in the title or the address of a source. Not recognised are postal addresses, numbers in words, over two lines or with unusual signs in them such as `evil[.]com`, a number with spaces in a link that stands in another link, numbers of eight digits or fewer that begin without 0 or +, those that end like an amount (`350 000 000`, `65000-75500`), and those with dots behind the place in a list, such as `1.06.12.34.56.78`.
8. **A second model checks.** It gets the question, the answer, and from the texts that the answer names the paragraphs around it, at most 30,000 letters. For each sentence it says what is wrong with it: something that the website does not say, or a condition of the rule that this visitor needs and that is missing. At the end it says whether the visitor learns what they asked.
9. **What does not pass is written once more**, with the problems beside it, and checked again. If that does not pass either, the visitor gets the operator's own sentence and the contacts.
10. **One write finishes.** It stores the answer, and shows it only if the site is on and every text behind it is still public at that moment. An earlier answer reaches the model only while the texts behind it are public.

An answer goes on with the settings it began with. A change of the model or of a cap counts from the next question.

**Staff can try a question** in the panel, also against a text that nobody has saved yet and while the assistant is off. They get what a visitor would, with the reasons. It costs money like any other question and counts against the same caps. Only its trace is kept. Like a change, it is refused while a backup is restored, and to somebody whose role has just been taken away.

The model has no tools and no access to data. **The checks lower the number of wrong answers. They do not guarantee zero, and we never claim that.**

## Reading the website

- The operator gives one address. The assistant reads that page and all that lies under it, every day or every week, and when somebody asks for it. Staff see the state of every page and can leave pages out.
- **It behaves as a guest.** It follows `robots.txt` and `noindex`, reads two pages at a time, and says its name, `WebsiteAssistant`.
- **A page that needs a browser gets one.** Every page is first read with a plain request, which is quick and free. If it has fewer than 500 letters of text, Browser Run opens it at Cloudflare, runs its scripts and gives back what they wrote. This happens for any website, with nothing to set. A page that forbids to be read is not sent there. When the browser cannot show a page, what the plain request found is used, or for up to 30 days the last text if that is at least twice as long.
- **What it does not see:** what a page loads only after a click or while somebody scrolls, the text in a frame, and what scripts add to a page that has 500 letters without them.
- **It keeps the main text only**, with its headings, lists and tables. Menus, cookie notices, buttons and what visitors wrote are left out, but a button that shows a price stays. Of the start page, what stands around the main text is kept too, without its links, because opening hours and contact details are often in the footer.
- **One round goes on over many runs of the timer.** Pages come from the sitemap and from the links of the pages that were read, the start page first. A page on which two runs break off is given up until the next round and shown as one that failed, so that it cannot stop the others.
- **A page that names another one as its original** (`canonical`) is left out only when that one was read before and has the same title, or when staff left it out. Many websites name a wrong one, and a text that is there twice does less harm than one that is missing.
- **A page is gone only when that is sure.** If a round could not see everything, such as after a sitemap that could not be read in two tries, it asks the pages that it knows themselves.
- **What is known about a page and its text are kept apart.** The table `page` says what came of the last try, `page_text` has what visitors are answered from and until when. All decisions about a round are made in one class without a database, `RoundPages`.
- **A page that cannot be read keeps its last text** for 30 days, because most troubles pass. A page that is gone, or that forbids to be read, loses it at once. When the operator gives another address, the old pages are used until the new website was read to the end.
- What staff wrote wins over a page that says something else.

## Search

- A text is cut at its headings into parts of at most 1,500 letters, and a part knows the headings above it. Only a paragraph that is longer than that is cut, behind a line, a sentence or a word. A heading with nothing below it is a part of its own.
- **A site under 90,000 letters is read whole**, in the same order for every question, so a provider can keep it in its cache.
- **In a larger one, two searches decide together:** by the words that a part shares with the question (BM25), and by what it means (`bge-m3`, on Workers AI). The model gets the nearest 60,000 letters.
- **A question that goes on from the one before it** is searched twice, alone and together with that one. So "And how much is it?" finds the right part, and a new subject does too.
- Texts are learned every hour, and right after a website was read. Learning means that the numbers of each passage are kept in the database. A passage is one or more neighbouring parts, up to 1,000 letters, or one part that is longer. A text that was published a moment ago, or that staff only try, is learned together with the question. Sites are learned from 85,000 letters on, a little before that is needed.
- The model that makes these numbers reads the texts as they are, also with contacts that nobody confirmed. It only gives numbers back, and never writes or checks an answer.
- All passages are compared for each question. That takes 0.1 seconds for the largest website that is allowed, and there is no index that could be behind.
- **If the search by meaning does not work, or most of the site is not learned yet, words have to do.** The model then gets the nearest 90,000 letters. The trace of the answer says how it was found. Without the binding `AI`, there is only the search by words.

## Sign-in

- **An invitation is a link that lets one person add one passkey.** It works once: for 3 days when a colleague makes it, 1 day when it comes from the command for owners, 10 minutes for another device of one's own. The command makes the first owner, and a new one when no owner can sign in any more.
- A new link, a role change, a reset or a removed passkey ends the older link. There is no session before there is a passkey.
- The device must check the person, by fingerprint, face or code. Address and origin are fixed in the settings of the Worker.
- A session lasts 7 days. The browser keeps 256 random bits in a `__Host-` cookie, and the database only their hash. Requests that change something must come from the panel's own address.
- Adding or removing a passkey needs a session younger than 15 minutes. The last passkey stays. A session ends with the passkey that opened it.
- **Only an owner can change an owner, and nobody can change their own access here.** So at least one owner always stays.
- With Cloudflare Access, the signed message of Access is checked, and its e-mail address must belong to somebody who was invited and has used their link. It is on as soon as one of its two settings is there, and then nothing works until both are, so that a typing mistake never opens the panel.

| Role          | May                                                        |
| ------------- | ---------------------------------------------------------- |
| Owner         | everything, also backups, other owners and deleting a site |
| Administrator | settings, people, and what editors may                     |
| Editor        | write and publish texts, read and delete conversations     |
| Viewer        | read texts and conversations                               |

## Installation and upgrades

- **One command installs and upgrades**, `pnpm go-live`. It makes what is missing, moves the database forward, uploads the chat and then the panel, and waits until both answer. It can be repeated after any interruption.
- **All settings and keys of an installation are in one file** on the operator's computer. Cloudflare does not show a secret again, so there is no other place to read them from.
- **It takes no address that is used by something else** without asking. Wrangler takes it at once where nobody can answer, so the command refuses to run without a terminal.
- **It says when nothing was uploaded.** Wrangler also ends well after a no, so the command reads in its notes whether there is a new version.
- **A step of the database must work with the release before it.** The old Workers go on for a moment with the new tables, and an operator can go back by one release.
- The installer knows only D1. PostgreSQL passes the same tests of the database, but who wants to use it has to connect it.

## Backup and restore

- A backup is made every night, or when an owner asks. It holds settings, the pictures and fonts of the looks, texts with all versions, people, the audit log, spending and conversations. It holds **no** passkeys, sessions, links, AI keys or keys of visitors.
- **One job at a time:** a backup or a restore. A run of the timer works on it for about a minute, and has it for five. If it is interrupted, a later run takes the job over, and the first one can no longer write.
- It is written in encrypted pieces, and the list of pieces last. A backup without that list is not shown. When a new one is complete, those older than 30 days are deleted. So there is always one, also when the newer ones fail.
- **A deleted conversation stays deleted.** First its name goes into a separate bucket, and then it leaves the database in one step. If the name cannot be written, nothing is deleted and whoever asked is told. A restore leaves out every name in that bucket.
- A conversation never expires earlier than it once said, because a backup may know only that day. A shorter retention counts for conversations from then on.
- **A restore works only in an empty installation.** It goes on after an interruption, or an owner gives it up. Until it ends, nobody can change anything. An owner can still sign in to follow it.
- After a restore, nothing is public by itself: assistants are off, texts are not published, and every person needs a new link. The panel shows what was public, and the team decides.
- Nobody knows what was spent after the backup, so the daily cap counts as spent for each day of this month since then. The assistant can answer again the next day, if that leaves something of the month. An owner who has looked at the provider's bill can raise the caps before.
- Cloudflare's own Time Travel brings back removed people and deleted conversations. Do not use it as a way back.

## Observability

- **Decision record**, one for each answer: texts used, every sentence with its check, the reason for a fallback, models, tokens, cost and time. The panel shows it under _Why this answer_. It is deleted with the conversation.
- **Trace**, one for each answer, each background job and each request that failed: the time and result of every step. What staff change is in the audit log instead. For an error it keeps the name and the functions where it happened, never the text of the error. Our own code writes only listed fields into it, never a visitor's words, an address or a key. A question that meets a limit leaves none. If a trace cannot be saved it is lost, and the answer is not.
- **Usage** is counted by day when an answer is settled and stored: questions, answers, tokens and cost of each model. It stays when the conversations are deleted. Prices come with a release, in the catalogue of `providers`.
- **Alerts** go out for six things: the spending is near its limit, a limit was reached, at least three of the newest answers failed and they are half of them, a site has no working AI model, the website cannot be read, or background work is late. Each is raised once for the same reason. Owners and administrators get it by e-mail unless they switch it off, and a webhook gets it for a team channel in Slack, Google Chat or Mattermost. A message that does not get through is tried five times in seven hours, and the panel shows for each one whether it arrived.
- **`/health/chores`** of the admin Worker answers 503 when background work is late. Our own timer cannot report that it stopped, so an external monitor must ask here.
- **`/health`** of each Worker reads the database. An external monitor should ask it every minute. If the panel is behind Cloudflare Access, both addresses need an exception there.
- Cloudflare's own logs are off, because they may be kept outside the EU.

## On the customer's site

- One script tag. The chat runs in an iframe with its own address, so scripts of the site cannot read it.
- The chat keeps its key for one browser tab and one site around it. No cookies. If the browser blocks storage, the chat works but does not survive a new page.
- Browsers enforce the list of allowed addresses. Scripts that call the chat directly meet the rate limits and the caps.
- The button and the window hang beside the `body` of the page. They stay when a site replaces its body, and effects of the page do not move them.
- **The chat in a page** is an element of our own, `<website-assistant>`, so the browser tells the script when a page adds or removes one. The window, the element and the page's own buttons and forms all use the same iframe and the same few messages to it.
- **Motion** is in `motion.css`, `loader.css` and two small scripts, one for the question that goes to its place and one for the window that grows out of the button. All of it is off for who asked for less motion. The field for the question never moves, because Safari would scroll the page after the cursor in it.
- **The look** is data in the settings of the site, with a default for every field, and says nothing about the site itself. That is why it can be copied, downloaded, and written by hand. `core/src/look` makes the style sheets from it: one for the chat page, one inside the script for the button. From three colours it makes all the others, light and dark, with a light and a shadow for the top, and each pair of text and background reaches 4.5 to 1.
- **Three layers of CSS:** our rules, the values of the look, and the owner's own rules, which are in no layer and so win. The AI notice is the exception: its rules are `!important` in the first layer, which has no name, so nobody can add to it and nothing later is stronger.
- **Pictures and fonts of a look** are in the database, each under the hash of what is in it, so they are part of every backup and of each old version of the settings. The panel draws a picture again before it uploads it, and the server takes only PNG and WOFF2. What no saved look uses is deleted after a day.
- **The preview in the panel** is the real button and the real chat, with invented answers, in a page of the panel that no other site can show.
- WCAG 2.2 AA, Romanian and English. A language is one file of messages for each package, and the compiler reports a missing text.

## Privacy and EU rules

- **Location.** Database and buckets are in the EU. Cloudflare is a US company, and a connection can be decrypted outside the EU, so we do not call this EU-only processing. Workers AI runs where Cloudflare has room, also outside the EU. It gets the question, without the personal data that was masked, and the texts. These are public, except a draft that staff try in the panel. An installation that must not use it leaves out the binding `AI`. Browser Run opens only public pages of the website and gets nothing of visitors. It runs on Cloudflare's global network, also outside the EU. Without the binding `BROWSER`, no page is opened there.
- **Retention** is 30 days unless the operator chooses otherwise.
- **What belongs to a visitor.** They can read, download and delete the chat themselves, from its menu. A chat has no name or address in it that we ask for, so somebody who writes to the owner later is found by the day and the words of a question. Staff can then download that conversation or delete it. No restore brings back a deleted one.
- **Deleting a site.** Only an owner can, and writes its name first. The settings, texts and pages go at once, and nobody finds its conversations any more. The rows of the conversations go in steps of 500, because there can be too many for one transaction, and an hourly timer does what is left. An empty file apart from the database remembers the name for ever, so a restore leaves the site out, and no other site can get this name. Backups that were made before still hold it until they are deleted, after 30 days.
- **What staff take along.** The owner and the administrators can download questions and answers as an Excel file, the newest 5,000 at once. The history says who did it.
- **AI notice** (AI Act, Art. 50(1)). A fixed label always says that this is AI. The operator can add text but not remove it.
- **Marking of answers** (AI Act, Art. 50(2)). In the open chat, each answer has the term of schema.org for what a trained model wrote. Programs find it with `[itemprop="digitalSourceType"]`. A text that is shown word for word has it too, because a model chose it. A downloaded chat says in its first lines that it is with an AI assistant. A copied text loses the mark. From 200 tokens on, the EU's code of practice asks for an invisible watermark, and the product has none. It has no tool either with which people can check a text. Most answers are shorter: of 1,985 that models wrote in our measurements, half had at most 223 letters and 95 of 100 at most 484.
- **Cyber Resilience Act.** By the Commission's guidance, free software that anybody can install is not placed on the market, also when paid services are offered beside it (point 56). What people only use through a browser is not a product by that alone (point 21). Whoever charges for the software itself, its maintenance or an edition with support has the duties of a manufacturer (points 51 and 57). A company that keeps free software going can have the lighter ones of a steward (points 53 and 70).

## Limits

- A chat takes 200 questions. The next one opens a new chat, and the visitor sees both as one.
- A piece of a backup takes up to 50 rows, and one run of the timer makes up to 50 pieces. A larger backup goes on in the next minute.
- The assistant reads at most 500 pages of a website and uses at most 2 million letters of them. When there is more, the panel says how many pages, at least, were not read.
- A text has one public version. A new version that starts in the future takes the current one off at once. The panel says so before it publishes, and how to avoid the gap.
- A restored chat can be read by staff but not continued by the visitor, because a backup holds no keys of visitors.
- Staff find questions without typing accents, because each question is also stored in small letters without them.
- Safari does not keep the sign-in cookie of a page on `localhost`. Use Chrome or Firefox for `pnpm dev`.
- Cloudflare's paid plan, 5 USD a month, is needed in production. The free one stops at a daily number of requests.

## Not yet

Custom AI addresses, live handover to a person, voice, a hosted version for many customers.

## What was tested

**On a real Cloudflare account**, on 24 and 25.12.2026, with invented sites and few visitors: installation, upgrades without an interruption, the chat in Chrome, Firefox and Safari's engine, a chat on a website that is not on the list, addresses inside a network as a website, a lost database, and a restore from a backup. On 26.12.2026, the reader with Browser Run, on 18 pages of 14 websites.

How good the answers and the search are, with the limits that were set before, is in [packages/evals/RESULTS.md](../packages/evals/RESULTS.md). Five of the nine limits for answers are met, and it says which four are not. The search meets its limit in Romanian and misses it in English by one question.

**Why the Vercel AI SDK and not TanStack AI.** Against the same fake server, it gave the same error for every provider, rejected an answer in a broken format, and kept visitors' words out of its traces. TanStack AI did not. Its defaults are not safe for us, so our wrapper turns off recording, retries and the gateway, checks the finish reason before it reads an answer, and limits the length of every answer. Each of these has a test.

## Sources

- Cloudflare: [D1 location](https://developers.cloudflare.com/d1/configuration/data-location/), [D1 export of search tables](https://developers.cloudflare.com/changelog/post/2026-11-12-d1-export-virtual-tables/), [Durable Object location](https://developers.cloudflare.com/durable-objects/reference/data-location/), [data localisation by product](https://developers.cloudflare.com/data-localization/compatibility/), [traces and their location](https://developers.cloudflare.com/workers/observability/traces/), [OpenTelemetry export](https://developers.cloudflare.com/workers/observability/opentelemetry-export/), [calls between Workers](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/), [blocked fetch targets](https://developers.cloudflare.com/workers/runtime-apis/fetch/), [Hyperdrive cache](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/), [prices](https://developers.cloudflare.com/workers/platform/pricing/), [Browser Run](https://developers.cloudflare.com/browser-run/pricing/)
- AI in the EU: [Mistral](https://docs.mistral.ai/inference/regional-inference), [Claude on Amazon Bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock), [Titan embeddings](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-titan-text-embeddings-v2.html), [Cohere Embed v4](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-cohere-embed-v4.html)
- AI Act: [Article 50](https://artificialintelligenceact.eu/article/50/), [Commission guidelines](https://digital-strategy.ec.europa.eu/en/library/guidelines-transparency-obligations-providers-and-deployers-ai-systems), [code of practice on marking](https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content), [the term of schema.org](https://schema.org/TrainedAlgorithmicMediaDigitalSource)
- Cyber Resilience Act: [Regulation 2024/2847](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng), [Commission guidance C(2026) 6013](https://digital-strategy.ec.europa.eu/en/library/commission-publishes-new-guidance-support-timely-cyber-resilience-act-implementation)
- Security: [OWASP LLM Top 10 2026](https://genai.owasp.org/top-10-for-llm-applications-2026/), [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)
