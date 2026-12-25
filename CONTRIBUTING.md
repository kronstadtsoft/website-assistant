# Contributing

For anything larger than a small fix, open an issue first, so that nobody works for nothing. Faults that touch security go the way that [SECURITY.md](SECURITY.md) says.

## One command

```bash
pnpm check
```

It checks the format, the lint rules, unused code, types, all tests, and the browser tests. It takes one to two minutes, and a change is ready when it passes.

While you work, `pnpm --filter @website-assistant/<package> test` runs one package, and `pnpm format` fixes the format. The browser tests are the exception: `pnpm test:browser` runs them. They need their browsers once: `pnpm --filter @website-assistant/e2e exec playwright install`.

## Where a change goes

| You want to change                          | Look in                                                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| what is allowed, counted, checked or stored | `core`. It has the rules and knows no platform                                                                                                             |
| how it is stored                            | `database`: a store in `src/stores`, a new step in `src/migrations`. Then `pnpm --filter @website-assistant/cloudflare migrations` writes the files for D1 |
| how a page becomes text                     | `website`                                                                                                                                                  |
| what is found for a question                | `core/src/knowledge`                                                                                                                                       |
| a request                                   | `api`, or `identity` if it is about signing in                                                                                                             |
| what visitors see                           | `embed`                                                                                                                                                    |
| what staff see                              | `admin`, one folder for each page                                                                                                                          |
| what Cloudflare needs                       | `cloudflare`                                                                                                                                               |
| what `pnpm dev` starts and shows            | `cloudflare/scripts/dev.ts` and `cloudflare/local`                                                                                                         |
| how it is installed and upgraded            | `cloudflare/scripts/go-live.ts`                                                                                                                            |
| what the models are told                    | `core/src/answer/prompts.ts`. Then measure it, see [evals](packages/evals/README.md)                                                                       |

[docs/architecture.md](docs/architecture.md) explains how they work together.

## Tests

- **`e2e/test/golden-path.test.ts` is the most important one.** From an empty installation to an assistant that answers and gets better. If you read one test, read this one.
- `core/testing/contract` is what every database must do. A new query gets its test there, and then it runs on SQLite and PostgreSQL.
- `core/testing/shop` is a small shop with staff, texts and visitors, for tests of the rules.
- Every page of the panel and the chat is checked for accessibility, in light and dark, down to 320 pixels. Pictures of all of them are in `packages/e2e/dist/results` after a run.
- To run the database tests on a real PostgreSQL too, set `PG_URL` to an empty database.

A fault gets a test that fails before the fix.

## Rules of the code

Tools enforce most of them. Every lint rule is on. The ones that are off are in `.oxlintrc.jsonc` with the reason, and the code cannot switch a rule off.

- **Small outside, deep inside.** A module offers a few functions and hides how it works. Other packages import only from a package's public entry points.
- **One place for each rule.** If two places must agree, one of them is wrong.
- **Values from outside are parsed once**, where they come in. Inside, types are trusted.
- **The release before must still work with the database.** An upgrade changes the tables first and the Workers after, and whoever goes back keeps the new tables. So a step adds. What nobody uses any more is dropped one release later.
- **What must be true for a change is checked inside its transaction**, with `refuseUnless`. Never read first and write later.
- **Names say what something is, in whole words.** A comment says why, never what.
- **No visitor's words, keys or addresses in a trace or an error name.**
- Nothing stays for later: no unused option, no export only for a test, no code that nobody calls.

## Texts that people read

Short and plain, in Romanian and English. Romanian is written in Romanian, not translated. An error says what happened and what to do.
