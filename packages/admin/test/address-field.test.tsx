import { must } from '@website-assistant/core/must';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isDayOrNone } from '../src/conversations/filter.ts';
import { type AddressField, useAddressField, wholeIn } from '../src/parts/use-address-field.ts';

const DAY = '2027-01-31';
const LATER = '2027-02-01';
/** As the browser has it. A date that is half typed has no value, and only `badInput` tells it from an empty field. */
const HALF = { value: '', validity: { badInput: true } };

function whole(value: string): typeof HALF {
  return { value, validity: { badInput: false } };
}

function Day({
  onField,
  onDay,
}: {
  onField: (field: AddressField) => void;
  onDay: (day: string) => void;
}): ReactNode {
  onField(
    useAddressField({
      value: DAY,
      onChange: onDay,
      isWhole: isDayOrNone,
    }),
  );
  return null;
}

/** What gets into the address after somebody has typed these, one after the other. */
function daysAfter(...typed: (typeof HALF)[]): string[] {
  const fields: AddressField[] = [];
  const days: string[] = [];
  renderToString(
    <Day
      onField={(field) => {
        fields.push(field);
      }}
      onDay={(day) => {
        days.push(day);
      }}
    />,
  );
  for (const target of typed) {
    must(fields[0]).onType({ target });
  }
  vi.runAllTimers();
  return days;
}

describe('a day whose value is in the address', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('is there when it is whole, and gone when somebody has emptied the field', () => {
    expect(daysAfter(whole(LATER))).toStrictEqual([LATER]);
    expect(daysAfter(HALF, whole(''))).toStrictEqual(['']);
  });

  it('stays as it is while another one is half typed', () => {
    expect(daysAfter(HALF)).toStrictEqual([]);
    expect(daysAfter(whole('0202-01-01'))).toStrictEqual([]);
    expect(daysAfter(whole(LATER), HALF)).toStrictEqual([]);
  });

  it('is told from an empty field also when there was no day before', () => {
    expect(wholeIn(HALF, isDayOrNone)).toBeNull();
    expect(wholeIn(whole(''), isDayOrNone)).toBe('');
  });
});
