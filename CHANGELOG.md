# Changelog

## 0.1.1

- Programs can see that an answer was written by an AI, as Art. 50(2) of the AI Act asks. [How, and what it covers](docs/architecture.md#privacy-and-eu-rules).
- The documents say what the product does and what the EU rules mean for it.

## 0.1.0

The first release. [How good the answers are](packages/evals/RESULTS.md) was measured before it.

- **Chat** for any website, with one line of code. In Romanian and English, on phones and computers, and with a label that says it is an AI.
- **Answers** only from the pages of the website and from texts of the team, with the source. When there is none, it offers the contacts of the team.
- **Panel** for the team: texts with versions, the website, conversations, spending with limits, alerts, people with four roles, history, backups.
- **Models** of Claude, OpenAI and Mistral, with your own key.
- **Runs on Cloudflare** in your own account. One command installs and upgrades it. The database and the files are in the EU; [what can run elsewhere](docs/architecture.md#privacy-and-eu-rules).
