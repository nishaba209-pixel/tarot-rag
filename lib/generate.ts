/**
 * ============================================================================
 * PIPELINE B, STEP 3: GENERATE
 * ============================================================================
 *
 * Send the augmented prompt to a language model and return its reading.
 *
 * The model is Google Gemini, called over plain HTTPS (no SDK, so you can see
 * the exact request). Gemini has a free tier: create a key at
 * https://aistudio.google.com/apikey and set GEMINI_API_KEY.
 *
 * If there is no key, the free quota is used up, or the call fails for any
 * reason, we FALL BACK to a template reading built straight from the
 * retrieved passages. The app never breaks and never costs money; the
 * template is simply less fluent. This fallback is still "retrieval-
 * augmented": it is generation by template instead of by model.
 */
import type { DrawnCard, RetrievedPassage } from "./types";

type CardWithPassages = DrawnCard & { passages: RetrievedPassage[] };

export interface GenerationResult {
  text: string;
  generatedBy: "llm" | "template";
  note?: string;
}

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 25_000;

/** Ask Gemini for a reading. Throws on any failure (caller falls back). */
async function callGemini(system: string, prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("NO_KEY");
  // "gemini-flash-latest" is an alias Google keeps pointing at its newest
  // Flash model, which is on the free tier. Override with GEMINI_MODEL.
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";

  const response = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.9, // a little creativity suits tarot
        maxOutputTokens: 4096, // generous: newer models spend some tokens "thinking"
      },
    }),
  });

  if (response.status === 429) throw new Error("QUOTA"); // free-tier limit reached
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought) // skip the model's internal reasoning, if any
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error("EMPTY_RESPONSE");
  return text;
}

// ---------------------------------------------------------------------------
// Template fallback
// ---------------------------------------------------------------------------

/** Small deterministic pick, so the same card reads the same way each time. */
function pick<T>(options: T[], seed: string): T {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return options[hash % options.length];
}

/** Waite's sentences can be long; keep the first clause or two. */
function shorten(text: string, max = 160): string {
  if (text.length <= max) return text.replace(/\.$/, "");
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(";"), cut.lastIndexOf(","), 60)).replace(/[;,]$/, "");
}

function templateParagraph(card: CardWithPassages, question: string): string {
  const keywords = card.passages.find((p) => p.kind === "keywords");
  const waite = card.passages.find((p) => p.kind === "meaning");
  // "The Fool upright: new beginnings, spontaneity." -> "new beginnings, spontaneity"
  const themes = keywords?.text.split(":")[1]?.trim().replace(/\.$/, "") ?? "";
  const orientation = card.reversed ? "reversed" : "upright";

  const opener = pick(
    [
      `In the ${card.position.toLowerCase()} position, which speaks of ${card.positionMeaning}, you drew ${card.name}, ${orientation}.`,
      `${card.position}: ${card.name}, ${orientation}. This position shows ${card.positionMeaning}.`,
      `For ${card.positionMeaning}, the cards offer ${card.name}, ${orientation}.`,
    ],
    card.cardId + card.position,
  );
  const body = themes ? `Its themes here are ${themes}.` : "";
  const quote = waite ? `Waite, writing in 1911, listed: "${shorten(waite.text)}."` : "";
  const tie = question
    ? pick(
        [
          "Notice where these themes already show up in your situation.",
          "Ask yourself how this energy fits what you asked about.",
          "Take what resonates with your question and leave the rest.",
        ],
        card.cardId,
      )
    : "";
  return [opener, body, quote, tie].filter(Boolean).join(" ");
}

export function templateReading(cards: CardWithPassages[], question: string): string {
  const intro = question
    ? `You asked: "${question.replace(/[.?!]*$/, "")}${/[?!]$/.test(question) ? question.slice(-1) : ""}" Here is what the cards suggest.`
    : "Here is what the cards suggest for you today.";
  const closing =
    cards.length > 1
      ? `Taken together, ${cards.map((c) => c.name).join(", ")} describe a path rather than a fixed fate. Tarot is a mirror for reflection: what you do next is still yours to choose.`
      : "Treat this card as a prompt for reflection rather than a prediction. What you do next is yours to choose.";
  return [intro, ...cards.map((c) => templateParagraph(c, question)), closing].join("\n\n");
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------
export async function generateReading(
  system: string,
  prompt: string,
  cards: CardWithPassages[],
  question: string,
): Promise<GenerationResult> {
  try {
    const text = await callGemini(system, prompt);
    return { text, generatedBy: "llm" };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (reason !== "NO_KEY") console.warn("Gemini call failed, using template:", reason);
    const note =
      reason === "NO_KEY"
        ? "Written from a template (no AI key is set)."
        : reason === "QUOTA"
          ? "The free AI quota is used up for now, so this reading was written from a template."
          : "The AI writer was unavailable, so this reading was written from a template.";
    return { text: templateReading(cards, question), generatedBy: "template", note };
  }
}
