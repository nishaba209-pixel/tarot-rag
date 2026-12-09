/**
 * ============================================================================
 * PIPELINE B: POST /api/reading   (retrieve -> augment -> generate)
 * ============================================================================
 *
 * Request body:  { "spread": "one-card" | "three-card", "question": "..." }
 * Response:      a Reading (see lib/types.ts): the cards, the passages that
 *                were retrieved for each, and the written reading.
 *
 * The whole RAG flow for one request, in order:
 *   0. check the rate limit and validate input
 *   1. draw the cards                          (lib/deck.ts)
 *   2. RETRIEVE passages for each card         (lib/retrieve.ts)
 *   3. AUGMENT: build the prompt from them     (lib/augment.ts)
 *   4. GENERATE the reading (LLM or template)  (lib/generate.ts)
 */
import { NextResponse } from "next/server";
import { SPREADS, drawCards } from "@/lib/deck";
import { retrieveForCard } from "@/lib/retrieve";
import { SYSTEM_INSTRUCTIONS, buildPrompt } from "@/lib/augment";
import { generateReading } from "@/lib/generate";
import { checkRateLimit } from "@/lib/rateLimit";
import type { Reading } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_QUESTION_LENGTH = 300;

export async function POST(request: Request) {
  // --- 0a. Rate limit, keyed by the visitor's IP (Vercel sets x-forwarded-for).
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = checkRateLimit(ip);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `The cards need a rest. Please try again in about ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  // --- 0b. Validate input. Never trust what the browser sends.
  let body: { spread?: unknown; question?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const spread = SPREADS[typeof body.spread === "string" ? body.spread : ""];
  if (!spread) return NextResponse.json({ error: "Unknown spread." }, { status: 400 });
  const question = (typeof body.question === "string" ? body.question : "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUESTION_LENGTH);

  // --- 1. Draw the cards.
  const drawn = drawCards(spread);

  // --- 2. RETRIEVE the most relevant passages for each card.
  const cards = drawn.map((card) => ({ ...card, passages: retrieveForCard(card, question) }));

  // --- 3. AUGMENT: put those passages into the prompt.
  const prompt = buildPrompt(question, spread.name, cards);
  if (process.env.LOG_PROMPTS === "1") console.log("----- PROMPT -----\n" + prompt);

  // --- 4. GENERATE the reading (free LLM, or template fallback).
  const result = await generateReading(SYSTEM_INSTRUCTIONS, prompt, cards, question);

  const reading: Reading = {
    spread: spread.name,
    question,
    cards,
    reading: result.text,
    generatedBy: result.generatedBy,
    note: result.note,
  };
  return NextResponse.json(reading);
}
