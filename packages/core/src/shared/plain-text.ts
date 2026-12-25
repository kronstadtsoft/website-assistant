// Texts that people write, without what nobody sees and in plain letters.

// Characters that nobody sees but a model reads: zero-width, direction marks, tags, and codes for old terminals. And halves
// of a sign that takes two, which a database cannot keep as they are.
const INVISIBLE =
  /(?![\n\r\t])\p{Cc}|\p{Cs}|\u034F|[\uFE00-\uFE0F]|[\u180B-\u180F]|\u20E3|\u17B4|\u17B5|[\u00AD\u061C\u115F\u1160\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0\u{E0000}-\u{E0FFF}]/gu;

/** Letters and digits of formulas and of old screens, which some use as bold ones: 𝟎𝟕𝟐𝟐. */
const STYLED = /[\u{1D400}-\u{1D7FF}\u{1FBF0}-\u{1FBF9}]/gu;

export function visible(text: string): string {
  return text.replaceAll(INVISIBLE, '').replaceAll(STYLED, (sign) => sign.normalize('NFKC'));
}
