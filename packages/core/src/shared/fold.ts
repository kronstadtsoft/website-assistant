/** Small letters without accents, for searching and comparing: "Șase" is found by "sase". */
export function fold(text: string): string {
  return text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase();
}
