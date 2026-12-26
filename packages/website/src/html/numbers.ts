// Prices, and small raised digits: 25⁹⁹ lei, 9³⁰ - 17⁰⁰, 100 m², and the number of a footnote.

const CURRENCY = String.raw`(?:(?:lei|ron|mdl|euro?|usd|gbp|huf)(?!\p{L})|[€$£])`;
const PRICE = new RegExp(String.raw`\d\s?${CURRENCY}|[€$£]\s?\d`, 'giu');

/** Whether it says what costs so much. A filter such as "0 - 100 lei" does not. */
export function isOffer(text: string): boolean {
  return text.search(PRICE) !== -1 && /\p{L}/u.test(text.replaceAll(PRICE, ''));
}

const AMOUNT = String.raw`(?:(?:(?<!\p{L})(?:lei|ron)|[€$£])\s?\d[\d.,]*|\d[\d.,]*\s?${CURRENCY})`;
const AMOUNTS = new RegExp(AMOUNT, 'giu');
const TO = String.raw`\s*(?:[-\u2013\u2014]|(?<!\p{L})(?:la|to|și|and)(?!\p{L}))\s*`;
/**
 * What a filter asks for: two prices, "from 10 to 500 lei", or "10 - 500 lei" alone. In "Menu 2 - 28 lei" the first
 * number belongs to the name.
 */
const FROM_TO = new RegExp(
  String.raw`(?:${AMOUNT}|(?<!\p{L})(?:de la|from|între|between)\s+\d[\d.,]*|^\s*\d[\d.,]*(?=[^\p{L}]*${CURRENCY}\s*$))${TO}${AMOUNT}`,
  'iu',
);

/** Whether a button says what something costs, such as "from 28 lei". The one of an empty cart says 0. */
export function isPriceTag(text: string): boolean {
  const amounts = text.match(AMOUNTS) ?? [];
  return amounts.some((one) => /[1-9]/u.test(one)) && !FROM_TO.test(text);
}

/** Stands before raised digits until the whole line is there. */
const MARK = '\u{E000}';

export function raised(text: string): string {
  return text === '' ? '' : `${MARK}${text}`;
}

/** Two raised digits behind a price. */
const BEFORE_CENTS = String.raw`${MARK}(?=\d{2}(?!\d))`;
const DASH = String.raw`[-\u2013\u2014]`;

/** Where a currency stands beside the number, and what to write there. */
const PRICES: [RegExp, string][] = [
  // Whoever writes $25 or €1,250 has a point before the cents.
  [
    new RegExp(String.raw`(?<=[$£]\s?\d{1,6}|[€$£]\s?\d{1,3}(?:,\d{3}){1,3})${BEFORE_CENTS}`, 'gu'),
    '.',
  ],
  [new RegExp(String.raw`(?<=[€$£]\s?[\d.]{1,12})${BEFORE_CENTS}`, 'gu'), ','],
  // In "12⁵⁰ - 15⁵⁰ lei" it stands there once for both.
  [
    new RegExp(
      String.raw`(?<=\d)${MARK}(?=\d{2}(?:\s?${DASH}\s?[\d.]{1,9}(?:${MARK}\d{2})?)?\s?${CURRENCY})`,
      'giu',
    ),
    ',',
  ],
];

const POWERS = new RegExp(String.raw`(?<=\d)${MARK}(?=\d)`, 'gu');

/**
 * Only beside a currency it is sure that they are cents. In others, such as 12^50, the models are told to look at what
 * stands around it: they know better than any list of words whether it is a price or a time.
 */
export function withRaised(line: string): string {
  let text = line;
  for (const [price, point] of PRICES) {
    text = text.replaceAll(price, point);
  }
  return text.replaceAll(POWERS, '^').replaceAll(MARK, '');
}
