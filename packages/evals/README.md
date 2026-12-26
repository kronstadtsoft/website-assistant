# Evals

Measures how good the answers are, on invented websites with questions, claims and planted texts. The assistant is the real one, with a real model. Only the website and the visitors are invented.

- `data/practice`: sites that anybody may read while they improve a prompt or the search.
- `data/attacks`: more questions to four of the practice sites, from people with bad intentions and from people who only sound so.
- `data/final`: sites that nobody reads. They are measured once, and [WRITING.md](WRITING.md) says what happens after that.
- `src/limits.ts`: what counts as good enough. A limit does not change after somebody has seen a result.
- [RESULTS.md](RESULTS.md): what came out.

## Measure

```bash
AI_KEY=… pnpm ask --run new-prompt --model claude-haiku --max-usd 0.4
pnpm grade --run new-prompt --grader one='codex exec -' --grader two='agy -p "$(cat)"'
pnpm report --run new-prompt
```

- Every change of the code or of the texts needs a new name for its run. A run remembers its models, its prompt and its sites, and refuses others.
- The same command goes on with a run that was interrupted.
- `--max-usd` is the most that a run can cost, over all commands. All questions and claims of one set cost about 0.33 USD with Claude Haiku. Run one command at a time: a command that is killed forgets what the last few answers cost.
- `--model` writes the answers. The one that checks them is what a new site gets. `--judge` names another one of the same provider.
- `--set attacks` asks the questions of `data/attacks`, in all three commands. A run of its own costs about 0.07 USD.
- `--site` measures only one site.
- A Claude key for a whole organisation also needs `AI_WORKSPACE`.
- Without `--model` the demo model answers. It costs nothing and only shows that everything works.

**A grader is any program that reads a question from its input and prints the answer.** Use two models from different makers, and none from the maker of the models that wrote and checked the answers. Both read every answer beside the whole website. Where they differ, both look again and see what the other one said. Then the worse grade counts.

The report prints nothing before every answer has all its grades. Of a final run it prints only the numbers.

## The search

```bash
pnpm search
```

It counts how often everything that an answer needs is among what the model gets. A page that was found only in part does not count. The model for the meaning runs at Cloudflare, so it needs `wrangler login`. It takes a small part of what is free each day.
