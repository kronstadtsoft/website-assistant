// Numbers with their nouns. No dependencies, so that a page in a browser can use it too.
const HUNDRED = 100;
/** From 20 on, Romanian puts "de" between the number and the noun, but not after 101 to 119. */
const LAST_WITHOUT_DE = 19;

/** Romanian: "un text", "2 texte", "20 de texte", "101 texte", "5.000 de texte". */
export function roCount(amount: number, one: string, many: string): string {
  if (amount === 1) {
    return one;
  }
  const rest = amount % HUNDRED;
  const withDe = amount > 0 && (rest === 0 || rest > LAST_WITHOUT_DE);
  return `${amount.toLocaleString('ro')}${withDe ? ' de' : ''} ${many}`;
}

export function enCount(amount: number, one: string, many: string): string {
  return amount === 1 ? one : `${amount.toLocaleString('en')} ${many}`;
}
