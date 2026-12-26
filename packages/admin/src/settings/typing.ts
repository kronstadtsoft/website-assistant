// A form while somebody fills it in. Colleagues may save the same form meanwhile, so every field is followed apart.

export interface Typing<Form> {
  /** Each field as this person has last seen it on the server. */
  base: Form;
  /** Each field as it is on the screen. */
  form: Form;
}

/** The names of the fields that are not the same. */
export function differences<Form extends object>(one: Form, other: Form): string[] {
  const values = new Map(Object.entries(other).map(([name, value]) => [name, write(value)]));
  return Object.entries(one)
    .filter(([name, value]) => values.get(name) !== write(value))
    .map(([name]) => name);
}
/** The same for the same content, in whatever order its fields were put there. */
function write(value: unknown): string {
  return JSON.stringify(value, (_name, part: unknown) =>
    typeof part === 'object' && part !== null && !Array.isArray(part)
      ? Object.fromEntries(
          Object.entries(part).toSorted(([one], [other]) => one.localeCompare(other)),
        )
      : part,
  );
}

/** The form, with these fields taken from another one. */
function withFields<Form extends object>(form: Form, other: Form, names: string[]): Form {
  const taken = Object.entries(other).filter(([name]) => names.includes(name));
  return { ...form, ...Object.fromEntries(taken) };
}

/** What the fields show: what this person changed, and for the rest what the server has now. */
export function shownOf<Form extends object>({ base, form }: Typing<Form>, latest: Form): Form {
  return withFields(latest, form, differences(base, form));
}

/** The fields that this person and a colleague have both changed, and not to the same. */
export function clashIn<Form extends object>({ base, form }: Typing<Form>, latest: Form): string[] {
  const theirs = differences(base, latest);
  return differences(base, form)
    .filter((name) => theirs.includes(name))
    .filter((name) => differences(form, latest).includes(name));
}

export function afterTyping<Form extends object>(
  typing: Typing<Form>,
  latest: Form,
  change: Partial<Form>,
): Typing<Form> {
  const mine = differences(typing.base, typing.form);
  return {
    base: withFields(latest, typing.base, mine),
    form: { ...shownOf(typing, latest), ...change },
  };
}

/** `sent` is what was saved, and `typed` is what it was made from. Only what was typed since then is still a change. */
export function afterSaving<Form extends object>(
  { form }: Typing<Form>,
  typed: Typing<Form>,
  sent: Form,
): Typing<Form> {
  return { base: sent, form: withFields(sent, form, differences(typed.form, form)) };
}

/** In a clash, the fields of the colleague. Everything else that was typed stays. */
export function withTheirs<Form extends object>(typing: Typing<Form>, latest: Form): Typing<Form> {
  const clash = clashIn(typing, latest);
  return {
    base: withFields(typing.base, latest, clash),
    form: withFields(typing.form, latest, clash),
  };
}
