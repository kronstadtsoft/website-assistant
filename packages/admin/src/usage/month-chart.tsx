import type { ReactNode } from 'react';
import { count, moneyOfNano, nameOfDay } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { type Day, roundAbove } from './month.ts';

const WHOLE = 100;
const WEEK = 7;

/**
 * The questions of each day, one column for each. The legend gives way to the numbers of the day under the pointer.
 * The table of days says the same, so this is only for the eye.
 */
export function MonthChart({ days }: { days: Day[] }): ReactNode {
  const top = roundAbove(Math.max(1, ...days.map(({ questions }) => questions)));
  return (
    <figure className="chart" aria-hidden="true">
      <figcaption className="legend">
        <span className="wait">{words.conversations.outcomes.fallback}</span>
        <span className="bad">{words.usage.failed}</span>
        <span className="rest">{words.usage.rest}</span>
      </figcaption>
      <div className="plot">
        <span className="scale">{count(top)}</span>
        {days.map((day) => (
          <Column key={day.day} day={day} top={top} />
        ))}
      </div>
      <div className="dates">
        {days.map(({ day }, index) => (
          <span key={day}>{index % WEEK === 0 && index + 1}</span>
        ))}
      </div>
    </figure>
  );
}

function Column({
  day: { day, questions, unanswered, failed, nanoUsd },
  top,
}: {
  day: Day;
  top: number;
}): ReactNode {
  const says = words.usage.onDay({ questions, unanswered, failed });
  return (
    <div className="column">
      <Part kind="bad" share={failed / top} />
      <Part kind="wait" share={unanswered / top} />
      <Part kind="rest" share={(questions - unanswered - failed) / top} />
      <p>{`${nameOfDay(day)}: ${says}, ${moneyOfNano(nanoUsd)}`}</p>
    </div>
  );
}

function Part({ kind, share }: { kind: 'bad' | 'wait' | 'rest'; share: number }): ReactNode {
  return share > 0 && <div className={kind} style={{ height: `${share * WHOLE}%` }} />;
}
