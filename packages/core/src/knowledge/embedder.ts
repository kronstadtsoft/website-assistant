/** A model that turns texts into vectors. Those of two texts are near each other when they mean something near. */
export interface Embedder {
  /** Vectors of two models cannot be compared. */
  model: string;
  /** One vector for each text, in the same order. All have the same length. Fails when it takes longer than `within`. */
  embed: (texts: string[], within: number) => Promise<number[][]>;
}
