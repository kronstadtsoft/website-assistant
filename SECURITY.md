# Security

## Report a fault

Please report it in private, on the **Security** tab of this repository, under **Report a vulnerability**. Do not open an issue for it.

Say what you did, what happened, and on which version. Please test only on your own installation. You get an answer within a week.

## Which versions get fixes

Only the newest release. The database is upgraded by the same command that installs a release, so moving to it is one step.

## What it must hold

These are faults, whoever finds a way around them:

- A visitor reads another visitor's conversation, or anything that is not published.
- Somebody without an account, or with a role that does not allow it, changes something in the panel or reads it.
- A key of an AI provider leaves the installation, or stands in a page, a log, a trace or a backup.
- A website that is not on the list of a site gets its chat.
- A text on a page makes the assistant show a phone number, an address or a link that the team did not confirm.
- A visitor makes the installation spend more than its limits allow.
- The page reader reaches an address inside a network.

## What is known

- Somebody who can write on a page that the assistant reads, such as in a comment, can get a false statement into an answer. In [the measurement](packages/evals/RESULTS.md) that was 1 of 24 tries. Leave pages with comments out of what is read.
- Contacts in words, over two lines, or with unusual signs between the letters are not recognised. The list is in [docs/architecture.md](docs/architecture.md#how-an-answer-is-made).
