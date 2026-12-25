// What staff decide about the website as somebody types it, and back.
import type { WebsiteSettings } from '@website-assistant/core';
import { MAX_WEBSITE, type Rhythm } from '@website-assistant/core/values';
import {
  isLeftOut,
  isUnder,
  pathIn,
  ruleFor,
  ruleOf,
  websiteIn,
} from '@website-assistant/core/website-address';
import { words } from '../messages/messages.ts';
import { linesOf, withScheme } from '../parts/typed.ts';

export interface WebsiteForm {
  address: string;
  rhythm: Rhythm;
  /** One on each line. */
  leaveOut: string;
}

export function formOf({ address, rhythm, leaveOut }: WebsiteSettings): WebsiteForm {
  return { address, rhythm, leaveOut: leaveOut.join('\n') };
}

export function settingsFrom(form: WebsiteForm): WebsiteSettings {
  const { address, rhythm } = form;
  return { address: withScheme(address), rhythm, leaveOut: rulesIn(form).rules };
}

/** Empty is not wrong yet. */
export function isWrongAddress(address: string): boolean {
  return address !== '' && websiteIn(withScheme(address)) === null;
}

/** The pages that are left out, each rule once, and what is wrong with them. */
export function rulesIn({ address, leaveOut }: Pick<WebsiteForm, 'address' | 'leaveOut'>): {
  rules: string[];
  wrong: string | null;
} {
  const lines = linesOf(leaveOut).map((line) => ({
    line,
    rule: ruleFor(withScheme(address), line),
  }));
  const rules = [...new Set(lines.flatMap(({ rule }) => rule ?? []))];
  const bad = lines.find(({ rule }) => rule === null);
  if (bad) {
    return {
      rules,
      wrong: isLong(bad.line) ? words.website.longRule : words.website.badRule(bad.line),
    };
  }
  return { rules, wrong: rules.length > MAX_WEBSITE.leaveOut ? words.website.tooManyRules : null };
}

/** What counts is the path as an address holds it. There, a letter such as "ș" takes six. */
function isLong(line: string): boolean {
  const base = 'https://example.com';
  return URL.canParse(line, base) && pathIn(new URL(line, base).href).length > MAX_WEBSITE.address;
}

/** The rules that keep this page away from the assistant. They say nothing about a page of an earlier address. */
export function rulesAbout({ address, leaveOut }: WebsiteSettings, url: string): string[] {
  return isUnder(address, url) ? leaveOut.filter((rule) => isLeftOut([rule], url)) : [];
}

/**
 * The settings that take this one page away from the assistant, or give it back if it is away. Null when nothing can be
 * decided about it alone: it is of an earlier address, no rule can name it, or a rule about many pages is about it too.
 */
export function switched(settings: WebsiteSettings, url: string): WebsiteSettings | null {
  const about = rulesAbout(settings, url);
  if (about.length > 0) {
    const leaveOut = settings.leaveOut.filter((rule) => !about.includes(rule));
    return about.some((rule) => ruleOf(rule).isStart) ? null : { ...settings, leaveOut };
  }
  const rule = ruleFor(settings.address, url);
  return rule === null ? null : { ...settings, leaveOut: [...settings.leaveOut, rule] };
}
