/** For things that can be there twice, such as a sentence or a step, so that only their place tells them apart. */
export function inOrder<T>(all: T[]): { place: number; one: T }[] {
  return all.map((one, place) => ({ place, one }));
}
