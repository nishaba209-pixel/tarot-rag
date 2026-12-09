/**
 * ============================================================================
 * PIPELINE A: INGESTION  (run with `npm run ingest`, and on every build)
 * ============================================================================
 *
 * Turns a raw book into a searchable index. Four steps:
 *
 *   1. LOAD    Read the source text: A.E. Waite, "The Pictorial Key to the
 *              Tarot" (1911, public domain), Project Gutenberg eBook #43548.
 *   2. PARSE   Find the passages that talk about each card and tag every
 *              passage with metadata (which card, what kind of passage,
 *              upright or reversed). Metadata lets us FILTER at search time.
 *   3. CHUNK   Split long passages into pieces of a few hundred characters,
 *              so that each search result is focused and fits in a prompt.
 *   4. EMBED   Turn every chunk into a vector (TF-IDF, see lib/tfidf.ts) and
 *              STORE everything in data/index.json.
 *
 * The API route (Pipeline B) imports data/index.json at runtime. Because the
 * index is built ahead of time, a reading never has to touch the book.
 *
 * Run `npm run ingest` after you change the source text, the chunking rules,
 * the card keywords or the tokenizer, then look at data/index.json.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DECK, type Card, type Rank, type Suit } from "../lib/cards";
import { computeIdf, vectorize } from "../lib/tfidf";
import type { Chunk, ChunkKind, Orientation, SearchIndex } from "../lib/types";

const ROOT = path.join(__dirname, "..");
const SOURCE_FILE = path.join(ROOT, "data/source/pictorial-key-to-the-tarot.txt");
const OUTPUT_FILE = path.join(ROOT, "data/index.json");
const SOURCE_NAME = "A.E. Waite, The Pictorial Key to the Tarot (1911)";

/** Chunking settings. Try changing these and see how retrieval changes. */
const MIN_CHUNK_CHARS = 350; // merge paragraphs until a chunk is at least this long
const MAX_CHUNK_CHARS = 900; // ...but never let a chunk grow past this

// A passage before it becomes a chunk (no id or vector yet).
interface Passage {
  card: Card;
  kind: ChunkKind;
  orientation: Orientation;
  text: string;
}

// ---------------------------------------------------------------------------
// Step 1: LOAD
// ---------------------------------------------------------------------------
const lines = readFileSync(SOURCE_FILE, "utf8").replace(/\r/g, "").split("\n");
console.log(`Loaded ${lines.length} lines from ${path.relative(ROOT, SOURCE_FILE)}`);

// ---------------------------------------------------------------------------
// Step 2: PARSE
// Each helper below knows the layout of one part of the book.
// ---------------------------------------------------------------------------

/** Collapse line breaks and extra spaces; drop the book's _italic_ markers. */
function clean(text: string): string {
  return text
    .replace(/\[Illustration[^\]]*\]/g, "")
    .replace(/_/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Index of the first line (at or after `from`) whose trimmed text matches. */
function findLine(pattern: RegExp, from = 0): number {
  for (let i = from; i < lines.length; i++) if (pattern.test(lines[i].trim())) return i;
  throw new Error(`Source layout changed: could not find ${pattern}`);
}

/** Split a block of lines into paragraphs (blank-line separated). */
function paragraphs(block: string[]): string[] {
  return block
    .join("\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Split "meaning text _Reversed_: reversed text" into its two halves. */
function splitReversed(text: string): { upright: string; reversed?: string } {
  const [upright, ...rest] = text.split(/_Reversed_:/);
  return { upright: clean(upright), reversed: rest.length ? clean(rest.join(" ")) : undefined };
}

const NUMBER_WORDS = [
  "ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN",
  "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN", "SEVENTEEN",
  "EIGHTEEN", "NINETEEN", "TWENTY", "TWENTY-ONE",
];

const majorByNumber = (n: number) => DECK.find((c) => c.arcana === "major" && c.number === n)!;
const minorBy = (suit: string, rank: string) =>
  DECK.find((c) => c.suit === (suit.toLowerCase() as Suit) && c.rank === (rank.toLowerCase() as Rank))!;

const passages: Passage[] = [];

// 2a. Part II, Section 2: "The Trumps Major and their Inner Symbolism".
//     Headings look like "ONE. THE MAGICIAN" or "ZERO. THE FOOL".
{
  const heading = new RegExp(`^(${NUMBER_WORDS.join("|")})\\. [A-Z ,]+$`);
  const start = findLine(heading);
  const end = findLine(/^SECTION 3$/, start);
  let current: { card: Card; body: string[] } | null = null;
  const flush = () => {
    if (current) {
      passages.push({ card: current.card, kind: "symbolism", orientation: "both", text: current.body.join("\n") });
    }
  };
  for (let i = start; i < end; i++) {
    const match = lines[i].trim().match(heading);
    if (match) {
      flush();
      current = { card: majorByNumber(NUMBER_WORDS.indexOf(match[1])), body: [] };
    } else current?.body.push(lines[i]);
  }
  flush();
}

// 2b. Part III, Section 2: the Minor Arcana, one entry per card.
//     Heading: "WANDS. KING." (the first card of a suit says "THE SUIT OF WANDS. KING.")
//     Body: a description of the picture, then "_Divinatory Meanings_: ...
//     _Reversed_: ...".
{
  const heading = /^(?:THE SUIT OF )?(WANDS|CUPS|SWORDS|PENTACLES)\. (KING|QUEEN|KNIGHT|PAGE|TEN|NINE|EIGHT|SEVEN|SIX|FIVE|FOUR|THREE|TWO|ACE)\.$/;
  const start = findLine(heading);
  const end = findLine(/^SECTION 3$/, start);
  let current: { card: Card; body: string[] } | null = null;
  const flush = () => {
    if (!current) return;
    const body = current.body.join("\n");
    const [description, meaning = ""] = body.split(/_Divinatory\s+Meanings_:/);
    const { upright, reversed } = splitReversed(meaning);
    passages.push({ card: current.card, kind: "symbolism", orientation: "both", text: description });
    if (upright) passages.push({ card: current.card, kind: "meaning", orientation: "upright", text: upright });
    if (reversed) passages.push({ card: current.card, kind: "meaning", orientation: "reversed", text: reversed });
  };
  for (let i = start; i < end; i++) {
    const match = lines[i].trim().match(heading);
    if (match) {
      flush();
      current = { card: minorBy(match[1], match[2]), body: [] };
    } else current?.body.push(lines[i]);
  }
  flush();
}

// 2c. Part III, Section 3: "The Greater Arcana and their Divinatory Meanings".
//     Entries look like "1. _The Magician._--Skill, ... _Reversed_: ..."
//     and the Fool is "_Zero._ _The Fool._--Folly, ...".
{
  const start = findLine(/^THE GREATER ARCANA AND THEIR DIVINATORY MEANINGS$/);
  const end = findLine(/^SECTION 4$/, start);
  for (const para of paragraphs(lines.slice(start + 1, end))) {
    const match = para.match(/^(?:(\d+)\.|_Zero\._) _[^_]+\._--([\s\S]*)$/);
    if (!match) continue; // commentary paragraphs, not card entries
    const card = majorByNumber(match[1] ? Number(match[1]) : 0);
    const { upright, reversed } = splitReversed(match[2]);
    passages.push({ card, kind: "meaning", orientation: "upright", text: upright });
    if (reversed) passages.push({ card, kind: "meaning", orientation: "reversed", text: reversed });
  }
}

// 2d. Part III, Section 4: "Some Additional Meanings of the Lesser Arcana".
//     A suit line ("WANDS.") followed by entries "_King._--... _Reversed_: ...".
{
  const start = findLine(/^SOME ADDITIONAL MEANINGS OF THE LESSER ARCANA$/);
  const end = findLine(/^SECTION 5$/, start);
  let suit = "";
  for (const para of paragraphs(lines.slice(start + 1, end))) {
    const suitMatch = para.match(/^(WANDS|CUPS|SWORDS|PENTACLES)\.$/);
    if (suitMatch) { suit = suitMatch[1]; continue; }
    const match = para.match(/^_(King|Queen|Knight|Page|Ten|Nine|Eight|Seven|Six|Five|Four|Three|Two|Ace)\._--([\s\S]*)$/);
    if (!match || !suit) continue;
    const card = minorBy(suit, match[1]);
    const { upright, reversed } = splitReversed(match[2]);
    passages.push({ card, kind: "additional", orientation: "upright", text: upright });
    if (reversed) passages.push({ card, kind: "additional", orientation: "reversed", text: reversed });
  }
}

// 2e. The modern keywords from lib/cards.ts, written for this app.
for (const card of DECK) {
  passages.push({ card, kind: "keywords", orientation: "upright", text: `${card.name} upright: ${card.upright.join(", ")}.` });
  passages.push({ card, kind: "keywords", orientation: "reversed", text: `${card.name} reversed: ${card.reversed.join(", ")}.` });
}

// Sanity check: every card should have Waite's meaning, upright and reversed.
// (One warning is expected: Waite gives no reversed meaning for the Two of
// Cups. The modern keywords still cover it.)
for (const card of DECK) {
  for (const orientation of ["upright", "reversed"] as const) {
    if (!passages.some((p) => p.card === card && p.kind === "meaning" && p.orientation === orientation)) {
      console.warn(`  warning: no ${orientation} meaning found for ${card.name}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Step 3: CHUNK
// Short passages stay whole. Long ones (the Major Arcana essays) are split
// on paragraph boundaries, merging small paragraphs so chunks are neither
// tiny nor huge. Paragraphs never get cut mid-sentence.
// ---------------------------------------------------------------------------
function chunkText(raw: string): string[] {
  const chunks: string[] = [];
  let buffer = "";
  for (const para of paragraphs(raw.split("\n")).map(clean).filter(Boolean)) {
    if (buffer && buffer.length + para.length > MAX_CHUNK_CHARS && buffer.length >= MIN_CHUNK_CHARS) {
      chunks.push(buffer);
      buffer = "";
    }
    buffer = buffer ? `${buffer} ${para}` : para;
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

const unvectorized: Omit<Chunk, "vector">[] = [];
for (const p of passages) {
  chunkText(p.text).forEach((text, i) => {
    unvectorized.push({
      id: `${p.card.id}:${p.kind}:${p.orientation}:${i}`,
      cardId: p.card.id,
      cardName: p.card.name,
      kind: p.kind,
      orientation: p.orientation,
      source: p.kind === "keywords" ? "Modern keywords (written for this app)" : SOURCE_NAME,
      text,
    });
  });
}

// ---------------------------------------------------------------------------
// Step 4: EMBED + STORE
// Compute IDF over every chunk, then a TF-IDF vector per chunk.
// The card name is prepended to the text that gets vectorised, so a passage
// about the Hermit "knows" it is about the Hermit even if it never says so.
// ---------------------------------------------------------------------------
const textForVector = (c: Omit<Chunk, "vector">) => `${c.cardName}. ${c.text}`;
const idf = computeIdf(unvectorized.map(textForVector));
const chunks: Chunk[] = unvectorized.map((c) => ({ ...c, vector: vectorize(textForVector(c), idf) }));

const index: SearchIndex = {
  builtAt: new Date().toISOString(),
  source: SOURCE_NAME,
  chunkCount: chunks.length,
  idf,
  chunks,
};
mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
writeFileSync(OUTPUT_FILE, JSON.stringify(index));

const kinds = chunks.reduce<Record<string, number>>((acc, c) => ((acc[c.kind] = (acc[c.kind] ?? 0) + 1), acc), {});
console.log(`Built ${chunks.length} chunks for ${DECK.length} cards:`, kinds);
console.log(`Vocabulary: ${Object.keys(idf).length} words`);
console.log(`Wrote ${path.relative(ROOT, OUTPUT_FILE)}`);
