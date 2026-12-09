/**
 * Shared types: the shape of the search index (written by Pipeline A, read by
 * Pipeline B) and of a reading (sent from the API to the web page).
 */
import type { SparseVector } from "./tfidf";

/** What a chunk talks about. */
export type ChunkKind =
  | "symbolism" // Waite's description of the picture and its inner meaning
  | "meaning" // Waite's divinatory meaning (the main fortune-telling text)
  | "additional" // Waite's "additional meanings" for the Minor Arcana
  | "keywords"; // short modern keywords written for this app

export type Orientation = "upright" | "reversed" | "both";

/** One searchable piece of text, with its metadata and vector. */
export interface Chunk {
  id: string;
  cardId: string;
  cardName: string;
  kind: ChunkKind;
  orientation: Orientation;
  source: string;
  text: string;
  vector: SparseVector;
}

/** data/index.json */
export interface SearchIndex {
  builtAt: string;
  source: string;
  chunkCount: number;
  idf: Record<string, number>;
  chunks: Chunk[];
}

/** A card as drawn in a reading. */
export interface DrawnCard {
  cardId: string;
  name: string;
  arcana: "major" | "minor";
  suit?: string;
  number?: number;
  position: string; // e.g. "Past"
  positionMeaning: string; // e.g. "what led you here"
  reversed: boolean;
}

/** A retrieved chunk, without its vector, plus its similarity score. */
export type RetrievedPassage = Omit<Chunk, "vector"> & { score: number };

/** What POST /api/reading returns. */
export interface Reading {
  spread: string;
  question: string;
  cards: Array<DrawnCard & { passages: RetrievedPassage[] }>;
  reading: string;
  generatedBy: "llm" | "template";
  note?: string; // e.g. why the template was used
}
