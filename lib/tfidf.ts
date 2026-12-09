/**
 * TF-IDF vectors: the "embedding" method this app uses.
 *
 * WHY TF-IDF AND NOT A NEURAL EMBEDDING MODEL?
 * A neural embedding model (OpenAI, Gemini, sentence-transformers...) turns
 * text into a dense vector of ~384-3072 numbers that captures meaning. That
 * either costs money per call, or needs a model file of tens of megabytes
 * loaded inside a serverless function. TF-IDF is free, has no dependencies,
 * and is small enough to ship as a JSON file. The RAG pipeline around it is
 * exactly the same: text -> vector -> similarity search -> top-k passages.
 * See the README for how you would swap in dense embeddings later.
 *
 * HOW IT WORKS
 *  - TF  (term frequency): how often a word appears in this passage.
 *  - IDF (inverse document frequency): how rare the word is across all
 *    passages. Rare words ("chariot", "grief") are more telling than common
 *    ones ("great", "man"), so they get a bigger weight.
 *  - A passage's vector = TF x IDF for every word in it. We store it as a
 *    sparse map { word: weight } because most words are absent (weight 0).
 *  - Vectors are scaled to length 1 ("L2-normalised"), so the dot product of
 *    two vectors is their cosine similarity: 1 = same direction, 0 = nothing
 *    in common.
 */
import { tokenize } from "./text";

/** A sparse vector: only non-zero weights are stored. */
export type SparseVector = Record<string, number>;

/** Count how often each token appears. */
function termFrequencies(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return tf;
}

/**
 * Compute the IDF weight of every word in a collection of documents.
 * idf(word) = log((1 + N) / (1 + documents containing word)) + 1
 * (the "+1"s are standard smoothing so no weight is ever zero or infinite.)
 */
export function computeIdf(documents: string[]): Record<string, number> {
  const docCount = new Map<string, number>();
  for (const doc of documents) {
    for (const term of new Set(tokenize(doc))) {
      docCount.set(term, (docCount.get(term) ?? 0) + 1);
    }
  }
  const n = documents.length;
  const idf: Record<string, number> = {};
  for (const [term, count] of docCount) {
    idf[term] = Math.log((1 + n) / (1 + count)) + 1;
  }
  return idf;
}

/** Turn any text (a passage or a query) into a normalised TF-IDF vector. */
export function vectorize(text: string, idf: Record<string, number>): SparseVector {
  const vector: SparseVector = {};
  for (const [term, count] of termFrequencies(tokenize(text))) {
    const weight = idf[term];
    if (weight === undefined) continue; // word never seen at ingestion: ignore it
    // 1 + log(count) dampens repetition: saying "love" 10 times isn't 10x as relevant.
    vector[term] = (1 + Math.log(count)) * weight;
  }
  // L2-normalise so that similarity doesn't depend on passage length.
  const length = Math.sqrt(Object.values(vector).reduce((sum, w) => sum + w * w, 0));
  if (length > 0) {
    for (const term in vector) vector[term] = round(vector[term] / length);
  }
  return vector;
}

/** Cosine similarity of two normalised sparse vectors = their dot product. */
export function cosineSimilarity(a: SparseVector, b: SparseVector): number {
  // Loop over the smaller vector for speed.
  const [small, large] = Object.keys(a).length < Object.keys(b).length ? [a, b] : [b, a];
  let dot = 0;
  for (const term in small) {
    const other = large[term];
    if (other !== undefined) dot += small[term] * other;
  }
  return dot;
}

/** Keep 4 decimals so the JSON index stays small. */
function round(x: number): number {
  return Math.round(x * 10000) / 10000;
}
