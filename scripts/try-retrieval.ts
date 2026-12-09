/**
 * Play with retrieval from the terminal, without the web app or any API key.
 *
 *   npm run try -- "will I find love this year"
 *
 * Prints the top passages in the whole index for your query, with scores.
 * Try different wordings and see how the results change: this is the best
 * way to build intuition for what vector search does well and badly.
 */
import { expandQuery, searchAll } from "../lib/retrieve";

const query = process.argv.slice(2).join(" ") || "a new beginning and a leap of faith";
console.log(`Query: "${query}"`);
console.log(`Expanded: "${expandQuery(query)}"\n`);
for (const p of searchAll(query, 8)) {
  console.log(`${p.score.toFixed(3)}  ${p.cardName} [${p.kind}, ${p.orientation}]`);
  console.log(`       ${p.text.slice(0, 140)}${p.text.length > 140 ? "…" : ""}\n`);
}
