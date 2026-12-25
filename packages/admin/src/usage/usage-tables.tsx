import type { ModelCost } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { count, moneyOfNano, nameOfDay } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import type { Day } from './month.ts';

/** The newest day comes first. Those on which nothing happened are left out. A trial by staff only costs money. */
export function Days({ days }: { days: Day[] }): ReactNode {
  const used = days.filter(({ questions, nanoUsd }) => questions > 0 || nanoUsd > 0);
  return (
    <Numbers
      title={words.usage.byDay}
      columns={[
        words.usage.day,
        words.usage.questions,
        words.conversations.outcomes.fallback,
        words.usage.failed,
        words.usage.cost,
      ]}
      rows={used
        .toReversed()
        .map(({ day, questions, unanswered, failed, nanoUsd }) => [
          nameOfDay(day),
          count(questions),
          count(unanswered),
          count(failed),
          moneyOfNano(nanoUsd),
        ])}
    />
  );
}

/** The dearest first. */
export function Models({ models }: { models: ModelCost[] }): ReactNode {
  return (
    <Numbers
      title={words.usage.byModel}
      columns={[words.usage.model, words.usage.tokensIn, words.usage.tokensOut, words.usage.cost]}
      rows={models.map(({ model, usage: { fresh, cacheRead, cacheWrite, out }, nanoUsd }) => [
        model,
        count(fresh + cacheRead + cacheWrite),
        count(out),
        moneyOfNano(nanoUsd),
      ])}
    />
  );
}

/** A table that opens. The first column names the row, so no two of them are the same. */
function Numbers({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: string[][];
}): ReactNode {
  return (
    <details>
      <summary>{title}</summary>
      <table className="numbers">
        <thead>
          <tr>
            {columns.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name = '', ...numbers]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {numbers.map((number, column) => (
                <td key={columns[column + 1]}>{number}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
