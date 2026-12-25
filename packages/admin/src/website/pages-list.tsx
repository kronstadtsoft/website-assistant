import { Link, useNavigate } from '@tanstack/react-router';
import type { PageInfo } from '@website-assistant/core';
import { type ReactNode, useEffect, useRef } from 'react';
import { count, day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { FilterSelect } from '../parts/filter-select.tsx';
import { Search } from '../parts/search.tsx';
import { useAddressField } from '../parts/use-address-field.ts';
import { AT_ONCE, GROUPS, isIn, matching, type PageFilter } from './page-filter.ts';
import { nameOf } from './page-name.ts';
import { PageState } from './page-state.tsx';

/** Every page that was found, and what somebody looks for among them. */
export function PagesList({
  site,
  address,
  pages,
  filter,
}: {
  site: string;
  /** Of the website. */
  address: string;
  pages: PageInfo[];
  filter: PageFilter;
}): ReactNode {
  const go = useNavigate({ from: '/sites/$site/website' });
  function look(change: PageFilter, replace = false): void {
    const search = (now: PageFilter): PageFilter => ({ ...now, most: undefined, ...change });
    void go({ to: '.', search, replace, resetScroll: false });
  }
  const { show, text = '', most = AT_ONCE } = filter;
  const search = useAddressField({
    value: text,
    onChange: (wanted) => look({ text: wanted || undefined }, true),
  });
  const found = matching(pages, filter);
  const isAll = show === undefined && text === '';
  return (
    <>
      <div className="row filters">
        <Search label={words.website.search} field={search} />
        <FilterSelect
          label={words.website.state}
          all={words.website.group(words.website.all, count(pages.length))}
          options={GROUPS.map((value) => ({
            value,
            name: words.website.group(
              words.website.groups[value],
              count(pages.filter((page) => isIn(page, value)).length),
            ),
          }))}
          value={show}
          onChange={(chosen) => look({ show: chosen })}
        />
      </div>
      <output className="soft">
        {found.length === 0 && words.website.nothingFound}
        {!isAll && found.length > 0 && words.website.found(count(found.length))}
      </output>
      {found.length > 0 && <Table site={site} address={address} pages={found} most={most} />}
      {found.length > most && (
        <div className="more">
          <Button onPress={() => look({ most: most + AT_ONCE }, true)}>{words.general.more}</Button>
        </div>
      )}
    </>
  );
}

function Table({
  site,
  address,
  pages,
  most,
}: {
  site: string;
  address: string;
  pages: PageInfo[];
  most: number;
}): ReactNode {
  const rows = useRef<HTMLTableSectionElement>(null);
  const before = useRef(most);
  useEffect(() => {
    // Whoever wanted more goes on with the first new one. The button is now far below, or gone.
    if (most > before.current) {
      rows.current?.rows[before.current]?.querySelector('a')?.focus();
    }
    before.current = most;
  }, [most]);
  return (
    <table>
      <thead>
        <tr>
          <th>{words.website.page}</th>
          <th>{words.website.state}</th>
          <th className="end">{words.website.changed}</th>
        </tr>
      </thead>
      <tbody ref={rows}>
        {pages.slice(0, most).map((page) => (
          <tr key={page.id}>
            <td>
              <Link to="/sites/$site/website/$id" params={{ site, id: page.id }}>
                {page.title ?? nameOf(page.url, address)}
              </Link>
              {page.title !== null && <span className="excerpt">{nameOf(page.url, address)}</span>}
            </td>
            <td>
              <PageState page={page} />
            </td>
            <td className="end soft">{page.changedAt !== null && day(page.changedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
