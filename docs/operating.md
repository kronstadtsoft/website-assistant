# Operating an installation

For whoever puts the assistant online and looks after it. What staff do in the panel is in the guide for them, in [Romanian](panel.ro.md) and in [English](panel.en.md).

Everything runs in your own Cloudflare account: two small programs (Workers), one database and two buckets, all with their data in the EU. There is no server to patch.

## What you need

- **A Cloudflare account with a domain in it**, the Workers paid plan (5 USD a month), and R2 switched on in the dashboard. The free plan stops at a daily number of requests, so it is only good for a trial.
- **Two addresses that nothing uses yet**, such as `chat.example.com` and `panel.example.com`. The installer makes them.
- **A computer** with Node 26 or newer, pnpm and git.
- **A key of an AI provider:** Claude, OpenAI or Mistral. Staff add it in the panel.

## Install

```bash
git clone --branch v0.4.0 https://github.com/kronstadtsoft/website-assistant.git
cd website-assistant
pnpm install
pnpm --filter @website-assistant/cloudflare exec wrangler login
pnpm go-live --chat https://chat.example.com --panel https://panel.example.com
```

The last command needs a terminal, because it asks before it takes an address that something else uses. Read what it asks. The command can be repeated after any interruption.

Then make the first owner. The link works once, within a day:

```bash
pnpm add-owner --name "Ana Pop" --email ana@example.com
```

**Choose the address of the panel for good.** Passkeys work only at the address where they were made. After a change, everybody needs a new link.

With several Cloudflare accounts, add `--account <ID>`. A second installation in the same account gets a name of its own, in every command: `--installation second`. Everything that belongs to it in the account then begins with `website-assistant-second`.

## The file to keep

`installations/website-assistant.env` holds the settings and two keys. Cloudflare never shows these keys again.

- **Put a copy into a password manager.** Without `BACKUP_KEY` nobody can open the backups. Without `SECRETS_KEY` the AI keys must be added again.
- It is not in git, and only your user can read it.
- On another computer, put your copy in the same place and run `pnpm go-live`.
- If it is lost, `pnpm go-live --new-keys` with both addresses makes a new one, with new keys. Fill in the other settings again, then run `pnpm go-live`. Older backups stay closed.

## Settings

Change them in this file, then run `pnpm go-live`. A change in Cloudflare's dashboard is gone after the next upgrade.

| Setting                          | What it does                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CHAT_ORIGIN`                    | Where visitors get the chat. After a change, the code on every site must be replaced                                                                                                                                                                                                                                                                                 |
| `ORIGIN`                         | Where staff work. After a change, everybody needs a new link                                                                                                                                                                                                                                                                                                         |
| `ALERTS_FROM`                    | The sender of the alerts, such as `assistant@example.com`. Its domain must be set up under Email Service in the dashboard                                                                                                                                                                                                                                            |
| `ALERTS_WEBHOOK`                 | An incoming webhook of Slack, Google Chat or Mattermost                                                                                                                                                                                                                                                                                                              |
| `ACCESS_TEAM`, `ACCESS_AUDIENCE` | Staff sign in with Cloudflare Access and not with passkeys. See [below](#sign-in-with-cloudflare-access)                                                                                                                                                                                                                                                             |
| `WORKERS_AI`                     | `yes` finds what a question means on a large site, with a model at Cloudflare. It does not always run in the EU. With `no`, large sites are searched by words only                                                                                                                                                                                                   |
| `BROWSER`                        | `yes` opens pages that have almost no text without their scripts in a browser at Cloudflare (Browser Run). In our tests a page took 1 to 10 seconds of it, most of them less than 5, and it can take about 20. The paid plan includes 10 hours a month, and more costs 0.09 USD an hour. The free plan has 10 minutes a day. With `no`, such pages stay almost empty |

Everything else is in the panel: texts, website, models, spending limits, how long conversations are kept.

## Watch it

Let a monitor outside Cloudflare ask these addresses every minute. Each answers 200 when all is well:

- `https://chat.example.com/health`
- `https://panel.example.com/health`
- `https://panel.example.com/health/chores`: 503 when backups, the reading of the website or other background work is late

**The assistant sends alerts itself** for spending near its limit, a limit that was reached, answers that fail, an AI key that does not work, a website that cannot be read, and background work that is late. It cannot report that it does not run at all. That is what the monitor is for.

Cloudflare's logs are off, because they may be kept outside the EU. What happened in one answer is in the panel, under the conversation.

## Upgrade

[CHANGELOG.md](../CHANGELOG.md) has the releases. For 0.4.0:

```bash
git fetch --tags
git checkout v0.4.0
pnpm install
pnpm go-live
```

- It upgrades the database first, then both Workers. Visitors do not notice.
- Before an upgrade, make a backup in the panel.
- **To go back one release,** check out the older version and run `pnpm install` and `pnpm go-live` again. The database keeps its new form, and the release before can work with it. Going back further is not supported. Version 0.3 does not know the greeting, the lights at the top, the font Modern and the question in a bubble, and shows what is nearest. When the settings of an assistant are saved there, these have to be set again after the next upgrade.

## Backups

The panel makes a backup every night, encrypted, and keeps it for 30 days. An owner can make one at any time. A backup has no passkeys, no AI keys, and no pages of the website. These are read again.

**A backup can only be restored into an empty installation.** So nothing is overwritten by mistake.

Backups that were made before `--new-keys` cannot be opened any more. Do not delete a database to get one of them back.

1. Take the code off the site, or leave it. Visitors see that the assistant cannot answer.
2. In the dashboard, delete the D1 database `website-assistant`. Of a second installation it is `website-assistant-second`. **Leave both buckets as they are.** They hold the backups, and the list of what was deleted for good.
3. Run `pnpm go-live`. It makes a new, empty database.
4. Make yourself an owner with `pnpm add-owner --name "Ana Pop" --email ana@example.com`. Open the link, choose the backup and restore it.
5. Everybody needs a new link, and the AI keys must be added again. The assistants are off and no text is public until an owner has looked at them.
6. Nobody knows what was spent after the backup, so for each day of this month since then the daily limit counts as spent. An assistant can answer again the next day, if that leaves something of the monthly limit. To let it answer sooner, look at the bill of the AI provider and raise the limits.

Do not use Time Travel of D1 for this. It brings back conversations that visitors have deleted, and people without access.

### When a bucket is lost

`pnpm go-live` says so, and makes an empty one.

- `website-assistant-backups`: the older backups are gone. Make a new one in the panel at once.
- `website-assistant-deleted`: nobody knows any more what was deleted for good. An older backup would bring it back, so do not restore one. Make a new backup in the panel at once.

## When something is wrong

| What you see                               | What to do                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------- |
| No owner can sign in                       | `pnpm add-owner` with another e-mail address. Then reset the old account in the panel |
| `/health` does not answer after installing | A new address can take up to an hour. Then look at the domain in the dashboard        |
| The website cannot be read                 | Its firewall may refuse programs. Let in the user agent `WebsiteAssistant`            |
| An alert does not arrive                   | Send a test in the panel under Alerts. It shows what the receiver answered            |
| The assistant shows only the contacts      | The panel says why at the top: no AI key, a limit that was reached, or no text        |

## Sign-in with Cloudflare Access

1. In Zero Trust, make a self-hosted application for the address of the panel, and allow the e-mail addresses of your staff.
2. Make a second application for `/health` and `/health/chores` with the action _Bypass_ for everyone, so that the monitor gets in.
3. Put the address of your team, such as `https://company.cloudflareaccess.com`, into `ACCESS_TEAM`, and the _Application Audience_ tag of the first application into `ACCESS_AUDIENCE`. Run `pnpm go-live`.

Staff still need an invitation in the panel. It gives them their role.

## Personal data

- **What is kept:** the questions and answers, for the number of days that the panel says. Phone numbers, e-mail addresses, personal codes, cards and accounts are replaced before a question is stored or sent.
- **Who gets it:** the AI provider gets the question and the texts that belong to it. So does Workers AI for a large site. A draft that staff try goes there too. List them in your privacy policy, and sign the data agreements of Cloudflare and of the AI provider.
- **OpenAI and Mistral can process in the EU,** if the key is made for it. The panel asks for the region. The direct API of Claude cannot.
- **When a visitor wants their data, or wants it deleted:** they can do both in the menu of the chat. If they write to you later, ask for the day and for some words of the question, find the conversation in the panel, and download or delete it. A deleted conversation does not come back with a backup.

## Take it away

First take the code off the site. Then delete in the dashboard: both Workers, the D1 database, and both buckets. Delete the AI key at the provider too.
