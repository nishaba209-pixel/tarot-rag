/**
 * Spreads and card drawing. Nothing RAG-specific here: this decides WHICH
 * cards the reading is about. The RAG part starts in lib/retrieve.ts.
 */
import { randomInt } from "node:crypto";
import { DECK } from "./cards";
import type { DrawnCard } from "./types";

export interface Spread {
  id: string;
  name: string;
  positions: Array<{ name: string; meaning: string }>;
}

export const SPREADS: Record<string, Spread> = {
  "one-card": {
    id: "one-card",
    name: "One card",
    positions: [{ name: "Guidance", meaning: "the message or advice for your question right now" }],
  },
  "three-card": {
    id: "three-card",
    name: "Past, present, future",
    positions: [
      { name: "Past", meaning: "what led you here, influences that are fading" },
      { name: "Present", meaning: "where you stand now, the heart of the matter" },
      { name: "Future", meaning: "where things are heading if nothing changes" },
    ],
  },
};

/**
 * How often a card comes out reversed. Many readers use 50%; one in three
 * keeps readings a little gentler for a general audience. Change it freely.
 */
const REVERSED_CHANCE = 1 / 3;

/** Shuffle a copy of the deck (Fisher–Yates) and deal one card per position. */
export function drawCards(spread: Spread): DrawnCard[] {
  const deck = [...DECK];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1); // crypto-grade randomness, no bias
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return spread.positions.map((position, i) => {
    const card = deck[i];
    return {
      cardId: card.id,
      name: card.name,
      arcana: card.arcana,
      suit: card.suit,
      number: card.number,
      position: position.name,
      positionMeaning: position.meaning,
      reversed: randomInt(1_000_000) < REVERSED_CHANCE * 1_000_000,
    };
  });
}
