import { Link } from '@tanstack/react-router';
import type { MonthOfUse, SiteState } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { count, money, moneyOfNano, nameOfMonth } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { countOf, daysOf, monthAfter, monthIn } from './month.ts';
import { MonthChart } from './month-chart.tsx';
import { useUsage } from './usage-data.ts';
import { Days, Models } from './usage-tables.tsx';

/** What visitors asked in a month, how often they got no answer, and what it cost. */
export function Usage({
  site,
  since,
  thisMonth,
}: {
  site: SiteState;
  /** The first day on which anything happened. */
  since: string;
  thisMonth: string;
}): ReactNode {
  // Undefined is this month, also when a new one begins while the page is open.
  const [wanted, setWanted] = useState<string>();
  const usage = useUsage(site.id, wanted);
  return (
    <section className="usage">
      <Months
        month={wanted ?? thisMonth}
        first={monthIn(since)}
        last={thisMonth}
        onChoose={(month) => setWanted(month === thisMonth ? undefined : month)}
      />
      <Loaded query={usage}>
        {(use) => (
          <>
            <Figures site={site} use={use} />
            {use.days.length > 0 && <Details use={use} />}
          </>
        )}
      </Loaded>
    </section>
  );
}

/** The name of the month, and the way to the ones around it. */
function Months({
  month,
  first,
  last,
  onChoose,
}: {
  month: string;
  first: string;
  last: string;
  onChoose: (month: string) => void;
}): ReactNode {
  return (
    <div className="top">
      <h2 aria-live="polite">{nameOfMonth(month)}</h2>
      <div className="row">
        <Button
          kind="quiet"
          disabled={month <= first}
          onPress={() => {
            onChoose(monthAfter(month, -1));
          }}
        >
          {words.usage.earlier}
        </Button>
        <Button
          kind="quiet"
          disabled={month >= last}
          onPress={() => {
            onChoose(monthAfter(month, 1));
          }}
        >
          {words.usage.later}
        </Button>
      </div>
    </div>
  );
}

function Figures({
  site: { id, settings },
  use: { month, thisMonth, spent, days },
}: {
  site: SiteState;
  use: MonthOfUse;
}): ReactNode {
  const { conversations, questions, unanswered, failed } = countOf(days);
  const isNow = month === thisMonth;
  return (
    <dl className="figures">
      <Figure name={words.general.conversations}>{count(conversations)}</Figure>
      <Figure name={words.usage.questions}>{count(questions)}</Figure>
      <Figure name={words.conversations.outcomes.fallback}>
        {isNow && unanswered > 0 ? (
          <Link
            to="/sites/$site/conversations"
            params={{ site: id }}
            search={{ result: 'fallback', from: `${month}-01` }}
          >
            {count(unanswered)}
          </Link>
        ) : (
          count(unanswered)
        )}
      </Figure>
      {failed > 0 && <Figure name={words.usage.failed}>{count(failed)}</Figure>}
      <Figure name={words.usage.spent}>
        {moneyOfNano(spent)}
        {isNow && <small> {words.usage.of(money(settings.caps.month))}</small>}
      </Figure>
    </dl>
  );
}

function Figure({ name, children }: { name: string; children: ReactNode }): ReactNode {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Details({ use: { month, days: used, models } }: { use: MonthOfUse }): ReactNode {
  const days = daysOf(month, used);
  return (
    <>
      <MonthChart days={days} />
      <Days days={days} />
      {models.length > 0 && <Models models={models} />}
    </>
  );
}
