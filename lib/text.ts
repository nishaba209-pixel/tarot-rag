/**
 * Text helpers shared by both pipelines.
 *
 * Pipeline A (ingestion) and Pipeline B (retrieval) MUST turn text into words
 * in exactly the same way, otherwise a query word would never match the same
 * word in the index. That is why the tokenizer lives in one shared file.
 */

/** Very common words that carry almost no meaning for search. */
const STOPWORDS = new Set(
  `a about above after again against all also am an and any are as at be because been
  before being below between both but by can could did do does doing down during each
  few for from further had has have having he her here hers herself him himself his how
  i if in into is it its itself just me more most my myself no nor not now of off on once
  only or other our ours ourselves out over own same she should so some such than that
  the their theirs them themselves then there these they this those through to too under
  until up very was we were what when where which while who whom why will with would you
  your yours yourself yourselves upon which thus hath unto may one another card cards
  also according account reading said says been shall`.split(/\s+/),
);

/**
 * A tiny "stemmer": it cuts common English endings so that related words
 * match ("worries" -> "worri", "worry" -> "worri"; "loving" -> "lov",
 * "love" -> "lov"). Real projects use the Porter stemmer or, more often today,
 * dense embeddings that understand meaning directly. This is good enough to
 * show the idea.
 */
export function stem(word: string): string {
  if (word.length > 5 && word.endsWith("ies")) return word.slice(0, -3) + "i";
  if (word.length > 4 && word.endsWith("y")) return word.slice(0, -1) + "i";
  if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 5 && word.endsWith("ed")) return word.slice(0, -2);
  if (word.length > 5 && word.endsWith("es")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  if (word.length > 3 && word.endsWith("e")) return word.slice(0, -1);
  return word;
}

/** Split text into lower-case, stemmed words, with stopwords removed. */
export function tokenize(text: string): string[] {
  return text
    .normalize("NFD") // "Métier" -> "Me\u0301tier", then the accent is dropped below
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ") // keep letters only
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
    .map(stem);
}
