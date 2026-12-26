# Website Assistant

An AI assistant for any website. It answers visitors only from the pages of the site and from texts that its staff wrote, shows the source, and offers the site's contacts when it has no answer.

- **The chat works on any website** with one line of code, on phones and computers, in Romanian and English. It is the same product for everybody: what differs is set in its panel.
- **It looks good from the start, and like your site:** choose your colour and it is ready. Fonts, logo, shape, button and your own CSS can be changed too, with a live preview. [What you can change](docs/look.en.md)
- **It fits where you need it:** in a window that opens from a button, as a part of a page, or behind your own buttons and forms, which can ask a question right away. [How to embed it](docs/look.en.md#in-a-page)
- **Reads the website by itself,** every day or every week, and opens pages that are almost empty without JavaScript in a browser. The team can add its own texts.
- **Models of Claude, OpenAI or Mistral,** with your own key. You see what it costs, set limits for a day and a month, and get a warning at the share of the monthly limit that you choose.
- **A panel for the team** with four roles: texts, conversations, spending, alerts, history and backups. Nobody needs to write code.
- **Made for EU rules:** it always says that it is an AI, keeps its database and files in the EU, and deletes conversations after a time that you choose. Questions go to the AI provider that you pick, and for a large website also to Cloudflare's AI. [More about this](docs/architecture.md#privacy-and-eu-rules)

On eight test websites that it had never seen, and with Claude Haiku, it gave a right answer to 93% of the questions that the website answers. [All results, also where it was wrong](packages/evals/RESULTS.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/chat.png" />
  <img src="docs/images/chat.gif" alt="The website of a bicycle workshop. Its button grows into the chat, which says that it is an AI assistant and offers three questions. One is pressed, and its answer opens with the source under it." />
</picture>

## Try it

Needs Node 26 or newer, pnpm, and Chrome or Firefox.

```bash
pnpm install
pnpm dev
```

- **Site with the assistant:** http://localhost:4400
- **Panel for staff:** the link that `pnpm dev` prints at its first start. It makes you the owner. After that, http://localhost:4402

The demo model costs nothing. It answers with sentences from the texts.

For another owner: `pnpm add-owner --local --name "Ana" --email ana@example.com`

## Put it online

You need a Cloudflare account with a domain, and a key of Claude, OpenAI or Mistral.

```bash
pnpm go-live --chat https://chat.example.com --panel https://panel.example.com
```

The same command upgrades later. [docs/operating.md](docs/operating.md) has every step, and what to watch, keep and do when something is wrong.

## Read next

- Guide to the panel, for staff: [Romanian](docs/panel.ro.md), [English](docs/panel.en.md)
- The look of the assistant: [Romanian](docs/look.ro.md), [English](docs/look.en.md)
- [CONTRIBUTING.md](CONTRIBUTING.md): where things are, and the rules of the code
- [docs/architecture.md](docs/architecture.md): how it works and why
- [SECURITY.md](SECURITY.md): how to report a fault, and what is known
- [CHANGELOG.md](CHANGELOG.md): what is in each release
- [packages/evals/RESULTS.md](packages/evals/RESULTS.md): how good the answers are, and how to measure them

## Licence

[MIT](LICENSE). The font [Figtree](https://github.com/erikdkennedy/figtree) in the chat has the [SIL Open Font License](https://openfontlicense.org).
