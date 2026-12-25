// One way to write SQL for both databases. A value is never part of the text, only of the list.
import { Row } from './row.ts';

/** Only this file can make one, so an object from outside is always a value, whatever its fields are called. */
export class Statement {
  /** The pieces of text between the values, so always one more than there are values. */
  readonly #text: readonly string[];
  readonly #values: readonly unknown[];

  constructor(text: readonly string[], values: readonly unknown[]) {
    this.#text = text;
    this.#values = values;
  }

  get values(): readonly unknown[] {
    return this.#values;
  }

  /** The two after each other. */
  with(other: Statement): Statement {
    const [start = '', ...rest] = other.#text;
    const last = this.#text.at(-1) ?? '';
    return new Statement(
      [...this.#text.slice(0, -1), `${last}${start}`, ...rest],
      [...this.#values, ...other.#values],
    );
  }

  /** The text for a driver. `mark` writes the place of a value, counted from 1. */
  render(mark: (place: number) => string): string {
    return this.#text
      .map((piece, index) => (index === 0 ? piece : `${mark(index)}${piece}`))
      .join('');
  }
}

/** The rows of each statement, in the same order. */
export type Results = Record<string, unknown>[][];

/** A connection to a database. A new database needs only these two. */
export interface Sql {
  readonly dialect: 'sqlite' | 'postgres';
  /** Only statements that change nothing. All of them see the same moment. */
  read: (statements: Statement[]) => Promise<Results>;
  /** All or nothing, and as if nobody else were writing. A guard that fails is thrown as `refusalOf` says. */
  write: (statements: Statement[]) => Promise<Results>;
}

/** A piece of SQL can stand inside another one. Everything else becomes a value. */
export function sql(text: TemplateStringsArray, ...values: unknown[]): Statement {
  let made = raw(text[0] ?? '');
  for (const [index, value] of values.entries()) {
    const piece = value instanceof Statement ? value : new Statement(['', ''], [value]);
    made = made.with(piece).with(raw(text[index + 1] ?? ''));
  }
  return made;
}

/** SQL from our own code. Never from outside. */
export function raw(text: string): Statement {
  return new Statement([text], []);
}

export function join(items: Statement[], separator: string): Statement {
  let joined = raw('');
  for (const [index, item] of items.entries()) {
    joined = index === 0 ? item : joined.with(raw(separator)).with(item);
  }
  return joined;
}

/** Values with commas between them. */
export function list(values: readonly unknown[]): Statement {
  return join(
    values.map((value) => sql`${value}`),
    ', ',
  );
}

/** A new row, by the names of its columns. A value can be a piece of SQL. */
export function insertInto(table: string, row: Record<string, unknown>): Statement {
  const columns = raw(Object.keys(row).join(', '));
  return sql`insert into ${raw(table)} (${columns}) values (${list(Object.values(row))})`;
}

/** The same, but only when the condition is true at that moment. */
export function insertWhen(
  condition: Statement,
  table: string,
  row: Record<string, unknown>,
): Statement {
  const columns = raw(Object.keys(row).join(', '));
  return sql`insert into ${raw(table)} (${columns})
    select ${list(Object.values(row))} where ${condition}`;
}

/** The rows of each statement, in the places of the statements. */
type RowsOf<Statements extends readonly Statement[]> = { [Place in keyof Statements]: Row[] };

export async function read<const Statements extends readonly Statement[]>(
  db: Sql,
  ...statements: Statements
): Promise<RowsOf<Statements>>;
export async function read(db: Sql, ...statements: Statement[]): Promise<Row[][]> {
  return rowsOf(await db.read(statements));
}

export async function write<const Statements extends readonly Statement[]>(
  db: Sql,
  ...statements: Statements
): Promise<RowsOf<Statements>>;
export async function write(db: Sql, ...statements: Statement[]): Promise<Row[][]> {
  return rowsOf(await db.write(statements));
}

/** Makes the changes, and reads what is there after them. Gives back only what was read. */
export async function writeThenRead<const Statements extends readonly Statement[]>(
  db: Sql,
  changes: Statement[],
  ...reads: Statements
): Promise<RowsOf<Statements>>;
export async function writeThenRead(
  db: Sql,
  changes: Statement[],
  ...reads: Statement[]
): Promise<Row[][]> {
  const results = await write(db, ...changes, ...reads);
  return results.slice(changes.length);
}

function rowsOf(results: Results): Row[][] {
  return results.map((rows) => rows.map((columns) => new Row(columns)));
}

export async function all(db: Sql, statement: Statement): Promise<Row[]> {
  const [rows] = await read(db, statement);
  return rows;
}

export async function first(db: Sql, statement: Statement): Promise<Row | null> {
  const [row = null] = await all(db, statement);
  return row;
}

/** Carries out one change. Returns how many rows it gave back with `returning`. */
export async function change(db: Sql, statement: Statement): Promise<number> {
  const [rows] = await write(db, statement);
  return rows.length;
}

/** The function that says where a text stands in another one, or 0. */
export function positionOf(dialect: Sql['dialect']): Statement {
  return raw(dialect === 'postgres' ? 'strpos' : 'instr');
}

/** Many texts as one value, because a statement takes few of them: "id in ${anyOf(db, ids)}". */
export function anyOf({ dialect }: Sql, texts: readonly string[]): Statement {
  const value = JSON.stringify(texts);
  return dialect === 'postgres'
    ? sql`(select one from jsonb_array_elements_text(cast(${value} as jsonb)) as item (one))`
    : sql`(select value from json_each(${value}))`;
}

/** Many objects as one value, to select from: "from ${eachOf(db, items)} as item", and then "item.value ->> 'name'". */
export function eachOf({ dialect }: Sql, items: readonly object[]): Statement {
  const value = JSON.stringify(items);
  return dialect === 'postgres'
    ? sql`jsonb_array_elements(cast(${value} as jsonb))`
    : sql`json_each(${value})`;
}
