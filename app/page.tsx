"use client";

/**
 * The web page. It only talks to POST /api/reading; all the RAG work happens
 * on the server. The "How this reading was made" panel shows the passages
 * that were retrieved for each card, so you can see retrieval at work.
 */
import { useMemo, useState } from "react";
import type { Reading } from "@/lib/types";
import { useReadAloud } from "./useReadAloud";

const SUIT_SYMBOL: Record<string, string> = { wands: "♣", cups: "♥", swords: "♠", pentacles: "♦" };
const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];

export default function Home() {
  const [spread, setSpread] = useState<"one-card" | "three-card">("three-card");
  const [question, setQuestion] = useState("");
  const [reading, setReading] = useState<Reading | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Split the reading into paragraphs once per reading (useMemo keeps the
  // same array between renders, so read-aloud isn't interrupted).
  const paragraphs = useMemo(() => (reading ? reading.reading.split(/\n\s*\n/).filter(Boolean) : []), [reading]);
  const voice = useReadAloud(paragraphs);

  async function draw(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setReading(null);
    try {
      const res = await fetch("/api/reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spread, question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setReading(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <p className="eyebrow">☾ ✦ ☽</p>
        <h1>Tarot Reading</h1>
        <p className="subtitle">Ask a question, draw your cards, and receive a reading drawn from A.E. Waite&apos;s classic guide.</p>
      </header>

      <form onSubmit={draw} className="panel">
        <label htmlFor="question">Your question (optional)</label>
        <textarea
          id="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          rows={2}
          placeholder="e.g. What should I focus on in my career this month?"
        />
        <div className="spreads" role="radiogroup" aria-label="Spread">
          <button type="button" role="radio" aria-checked={spread === "one-card"} className={spread === "one-card" ? "active" : ""} onClick={() => setSpread("one-card")}>
            One card
          </button>
          <button type="button" role="radio" aria-checked={spread === "three-card"} className={spread === "three-card" ? "active" : ""} onClick={() => setSpread("three-card")}>
            Past · Present · Future
          </button>
        </div>
        <button type="submit" className="draw" disabled={loading}>
          {loading ? "Shuffling…" : "Draw the cards"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {reading && (
        <section className="result">
          <div className="cards">
            {reading.cards.map((card) => (
              <figure key={card.position} className="card-slot">
                <figcaption className="position">{card.position}</figcaption>
                <div className={`card ${card.arcana} ${card.suit ?? ""} ${card.reversed ? "reversed" : ""}`}>
                  <span className="corner">{card.arcana === "major" ? ROMAN[card.number ?? 0] : SUIT_SYMBOL[card.suit ?? ""]}</span>
                  <span className="symbol">{card.arcana === "major" ? "✶" : SUIT_SYMBOL[card.suit ?? ""]}</span>
                  <span className="name">{card.name}</span>
                </div>
                <div className="orientation">{card.reversed ? "Reversed" : "Upright"}</div>
              </figure>
            ))}
          </div>

          <article className="panel reading">
            <div className="reading-head">
              <h2>Your reading</h2>
              {voice.supported && (
                <button
                  type="button"
                  className={`speak ${voice.speaking ? "on" : ""}`}
                  onClick={voice.speaking ? voice.stop : voice.play}
                  aria-pressed={voice.speaking}
                >
                  {voice.speaking ? "■ Stop" : "🔊 Read aloud"}
                </button>
              )}
            </div>
            {paragraphs.map((para, i) => (
              <p key={i} className={voice.speakingIndex === i ? "speaking" : ""}>
                {para}
              </p>
            ))}
            {reading.note && <p className="note">{reading.note}</p>}
          </article>

          <details className="panel sources">
            <summary>How this reading was made</summary>
            <p>
              For each card, the app <strong>retrieved</strong> these passages from its index, <strong>added</strong> them to the
              prompt, and then <strong>generated</strong> the reading
              {reading.generatedBy === "llm" ? " with an AI model" : " from a template"}. Scores show how similar each passage is to
              your question (0 to 1).
            </p>
            {reading.cards.map((card) => (
              <div key={card.position}>
                <h3>
                  {card.position}: {card.name} {card.reversed ? "(reversed)" : ""}
                </h3>
                <ul>
                  {card.passages.map((p) => (
                    <li key={p.id}>
                      <span className="tag">
                        {p.kind} · score {p.score.toFixed(2)}
                      </span>{" "}
                      {p.text}
                      <span className="source"> ({p.source})</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        </section>
      )}

      <footer>
        For entertainment and reflection only. Tarot readings are not predictions and are not a substitute for medical, legal,
        financial or psychological advice. Card meanings from A.E. Waite, <em>The Pictorial Key to the Tarot</em> (1911, public
        domain).
      </footer>
    </main>
  );
}
