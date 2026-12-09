/**
 * ============================================================================
 * PIPELINE B, STEP 1: RETRIEVE
 * ============================================================================
 *
 * Given a drawn card and the person's question, find the passages from the
 * index that best describe that card in this context.
 *
 * We combine two kinds of retrieval, which is very common in real RAG apps:
 *
 *  1. METADATA LOOKUP (exact): every chunk is tagged with its card and
 *     orientation, so we always fetch the card's core meaning and keywords.
 *     Without this, a question about "my job" could surface passages about
 *     the wrong card, or miss the core meaning entirely.
 *
 *  2. SIMILARITY SEARCH (fuzzy): among the card's remaining passages
 *     (Waite's symbolism essays and "additional meanings"), we rank by cosine
 *     similarity between the question's vector and each passage's vector and
 *     keep the top few. This is the classic "vector search" step.
 */
import indexJson from "../data/index.json";
import { cosineSimilarity, vectorize } from "./tfidf";
import type { Chunk, DrawnCard, RetrievedPassage, SearchIndex } from "./types";

// The index is built by `npm run ingest` (Pipeline A) and bundled with the app.
const index = indexJson as unknown as SearchIndex;

/** How many extra passages similarity search adds per card. */
const TOP_K_SIMILAR = 2;

/**
 * QUERY EXPANSION. Questions are written in modern words ("job", "crush")
 * that rarely appear in a book from 1911. If the question mentions a topic,
 * we add words that Waite DID use for that topic, so the sparse vectors can
 * overlap. Dense embeddings do this automatically, which is their big
 * advantage over TF-IDF.
 */
const TOPIC_WORDS: Array<[RegExp, string]> = [
  [/\b(love|crush|dating|partner|relationship|boyfriend|girlfriend|husband|wife|marriage|romance|ex)\b/i, "love lover marriage affection union heart passion"],
  [/\b(job|career|work|boss|promotion|business|interview|project|study|exam|school)\b/i, "work business undertaking enterprise success skill labour trade"],
  [/\b(money|finance|debt|rent|salary|invest|savings|buy|afford)\b/i, "money wealth gold riches prosperity fortune gain loss"],
  [/\b(friend|family|mother|father|sister|brother|parent|kids|children)\b/i, "friendship family home house kindness relative"],
  [/\b(health|healing|tired|stress|anxious|anxiety|sad|depressed|grief)\b/i, "sorrow grief rest healing trouble peace contentment"],
  [/\b(move|moving|travel|trip|abroad|new city|relocate)\b/i, "voyage journey travel change place departure"],
  [/\b(decide|decision|choice|choose|should i|option)\b/i, "choice decision wisdom judgment deliberation"],
];

export function expandQuery(question: string): string {
  const extra = TOPIC_WORDS.filter(([pattern]) => pattern.test(question)).map(([, words]) => words);
  return [question, ...extra].join(" ");
}

/** Remove the vector before sending a chunk to the prompt or the browser. */
function withoutVector({ vector: _vector, ...rest }: Chunk, score: number): RetrievedPassage {
  return { ...rest, score: Math.round(score * 1000) / 1000 };
}

/** Retrieve the passages that describe one drawn card for this question. */
export function retrieveForCard(card: DrawnCard, question: string): RetrievedPassage[] {
  const orientation = card.reversed ? "reversed" : "upright";

  // Only this card's chunks, and only those that match its orientation
  // (or apply to both). This is the metadata FILTER.
  const candidates = index.chunks.filter(
    (c) => c.cardId === card.cardId && (c.orientation === orientation || c.orientation === "both"),
  );

  // 1. Metadata lookup: core meaning + modern keywords, always included.
  const core = candidates.filter((c) => c.kind === "meaning" || c.kind === "keywords");

  // 2. Similarity search over the rest.
  const query = `${expandQuery(question)} ${card.name} ${card.position} ${card.positionMeaning} ${orientation}`;
  const queryVector = vectorize(query, index.idf);
  const ranked = candidates
    .filter((c) => !core.includes(c))
    .map((c) => ({ chunk: c, score: cosineSimilarity(queryVector, c.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_K_SIMILAR);

  return [
    ...core.map((c) => withoutVector(c, cosineSimilarity(queryVector, c.vector))),
    ...ranked.map(({ chunk, score }) => withoutVector(chunk, score)),
  ];
}

/** Free-text search over the whole index. Used by `npm run try` to explore. */
export function searchAll(query: string, k = 5): RetrievedPassage[] {
  const queryVector = vectorize(expandQuery(query), index.idf);
  return index.chunks
    .map((c) => ({ c, score: cosineSimilarity(queryVector, c.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ c, score }) => withoutVector(c, score));
}
