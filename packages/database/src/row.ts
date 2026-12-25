import type { z } from 'zod';

const WHOLE = /^-?\d+$/u;

/** One row of a result. Each column is read as the kind that it must be, so a wrong name or kind fails here and not later. */
export class Row {
  readonly #columns: Record<string, unknown>;

  constructor(columns: Record<string, unknown>) {
    this.#columns = columns;
  }

  text(column: string): string {
    const value = this.#read(column);
    if (typeof value !== 'string') {
      throw wrong(column, 'text');
    }
    return value;
  }

  textOrNull(column: string): string | null {
    return this.#read(column) === null ? null : this.text(column);
  }

  /** All of ours are whole. PostgreSQL sends the large ones as text. */
  number(column: string): number {
    const read = this.#read(column);
    const value = typeof read === 'string' && WHOLE.test(read) ? Number(read) : read;
    if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
      throw wrong(column, 'a whole number');
    }
    return value;
  }

  numberOrNull(column: string): number | null {
    return this.#read(column) === null ? null : this.number(column);
  }

  flag(column: string): boolean {
    const value = this.number(column);
    if (value !== 0 && value !== 1) {
      throw wrong(column, 'yes or no');
    }
    return value === 1;
  }

  flagOrNull(column: string): boolean | null {
    return this.#read(column) === null ? null : this.flag(column);
  }

  json<T>(column: string, form: z.ZodType<T>): T {
    return form.parse(JSON.parse(this.text(column)));
  }

  jsonOrNull<T>(column: string, form: z.ZodType<T>): T | null {
    return this.#read(column) === null ? null : this.json(column, form);
  }

  #read(column: string): unknown {
    if (!Object.hasOwn(this.#columns, column)) {
      throw wrong(column, 'a column');
    }
    return this.#columns[column];
  }
}

/** Without the value itself, because errors are logged. */
function wrong(column: string, wanted: string): Error {
  return new Error(`${column} is not ${wanted}`);
}

/** Neither database has the same kind of true and false, so both store 1 and 0. */
export function asFlag(value: boolean): 0 | 1 {
  return value ? 1 : 0;
}

export function asFlagOrNull(value: boolean | null): 0 | 1 | null {
  return value === null ? null : asFlag(value);
}
