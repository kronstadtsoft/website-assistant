/**
 * Neighbours together, as long as they are not longer than `most`. What is longer by itself stays alone. An item can be
 * shorter behind the one `before` it in its group.
 */
export function grouped<Item>(
  items: Item[],
  lengthOf: (item: Item, before?: Item) => number,
  most: number,
): Item[][] {
  const groups: Item[][] = [];
  let length = 0;
  for (const item of items) {
    const last = groups.at(-1);
    const together = length + lengthOf(item, last?.at(-1));
    if (last && together <= most) {
      last.push(item);
      length = together;
    } else {
      groups.push([item]);
      length = lengthOf(item);
    }
  }
  return groups;
}
