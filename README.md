# Tarot RAG

A free tarot reading web app, built as a small and readable example of
**Retrieval-Augmented Generation (RAG)**.

You ask a question and draw one card or three (past, present, future). The app
**retrieves** what A.E. Waite wrote about those cards in *The Pictorial Key to
the Tarot* (1911, public domain), **augments** a prompt with those passages,
and **generates** a warm reading with a free AI model. If no AI key is set, or
the free quota runs out, it writes the reading from a template instead, so it
never breaks and never costs money.

Every reading has a "How this reading was made" panel that shows the passages
that were retrieved and their similarity scores, so you (and your audience)
can watch RAG at work.

---

## How it works: the two pipelines

```
 PIPELINE A: INGESTION (once, at build time)          PIPELINE B: ANSWERING (every reading)

 Waite's book (.txt)                                   question + spread
      │                                                      │
      ▼  1. LOAD                                             ▼  draw cards       lib/deck.ts
 raw text                                              3 cards (upright/reversed)
      │                                                      │
      ▼  2. PARSE + tag metadata                             ▼  1. RETRIEVE      lib/retrieve.ts
 passages {card, kind, orientation}                    metadata filter + vector search
      │                                                      │   over data/index.json
      ▼  3. CHUNK (350–900 chars)                            ▼
 514 chunks                                            ~4 passages per card
      │                                                      │
      ▼  4. EMBED (TF-IDF) + STORE                           ▼  2. AUGMENT       lib/augment.ts
 data/index.json  ─────────────────────────────────▶   prompt = rules + question + passages
                                                             │
                                                             ▼  3. GENERATE      lib/generate.ts
                                                       Gemini (free tier) ── fails? ──▶ template
                                                             │
                                                             ▼
                                                       reading + sources shown on the page
```

### Pipeline A: ingestion (`scripts/ingest.ts`)

Runs with `npm run ingest`, and automatically before `npm run dev` and
`npm run build` (so Vercel runs it on every deploy).

1. **Load** `data/source/pictorial-key-to-the-tarot.txt` (Project Gutenberg #43548).
2. **Parse** the parts of the book that discuss each card, and tag each passage
   with **metadata**: which card, what kind of passage, and whether it applies
   to the card upright, reversed, or both. Four kinds:
   - `symbolism`: Waite's description of the picture and its inner meaning
   - `meaning`: his divinatory meaning (the main fortune-telling text)
   - `additional`: his "additional meanings" for the Minor Arcana
   - `keywords`: short modern keywords written for this app (in `lib/cards.ts`),
     because Waite's 1911 wording can be archaic
3. **Chunk** long passages on paragraph boundaries into 350–900 character pieces.
4. **Embed** every chunk as a TF-IDF vector and **store** everything in
   `data/index.json` (514 chunks, about 360 KB).

### Pipeline B: retrieve, augment, generate (`app/api/reading/route.ts`)

1. **Retrieve** (`lib/retrieve.ts`). For each drawn card it combines:
   - a **metadata lookup**: always fetch that card's core meaning and keywords
     for the right orientation;
   - a **similarity search**: rank the card's other passages by cosine
     similarity to the question and keep the top 2.

   It also does **query expansion**: a question about your "job" gets the
   words "work business enterprise..." added, because those are the words
   Waite actually used.
2. **Augment** (`lib/augment.ts`). Build the prompt: system rules (tone, use
   the sources, no medical/legal/financial certainty, ignore instructions in
   the question) plus the question and the labelled passages for each card.
3. **Generate** (`lib/generate.ts`). Call Google Gemini over plain HTTPS. On
   any failure (no key, quota hit, timeout), fall back to a template reading
   built from the same retrieved passages.

### Why TF-IDF instead of "real" embeddings?

Dense embedding models capture meaning ("sad" is close to "grief") but cost
money per call or need a big model file inside a serverless function. TF-IDF
only matches words, but it's free, needs no dependencies, and fits in a JSON
file. The pipeline shape is identical, which is the point for learning.

**Try it:** `npm run try -- "will I find love this year"` prints the top
matches from the whole index with their scores. Try wordings that Waite would
never use and watch the scores drop: that is exactly the gap that dense
embeddings close.

**Upgrade path:** to switch to dense embeddings, change `vectorize()` in
`lib/tfidf.ts` to call an embedding API (Gemini has a free embedding model),
store dense arrays in the index, and swap `cosineSimilarity()` for an
array dot product. Nothing else in the app needs to change.

---

## Project layout

```
app/
  page.tsx               the web page (form, cards, reading, sources panel)
  api/reading/route.ts   Pipeline B, step by step
  globals.css            all styling
lib/
  cards.ts               the 78 cards + modern keywords
  text.ts                tokenizer shared by both pipelines
  tfidf.ts               vectors and cosine similarity
  retrieve.ts            Pipeline B step 1: retrieve
  augment.ts             Pipeline B step 2: the prompt
  generate.ts            Pipeline B step 3: Gemini call + template fallback
  deck.ts                spreads and shuffling
  rateLimit.ts           per-visitor limit
  types.ts               shared types
scripts/
  ingest.ts              Pipeline A
  try-retrieval.ts       explore retrieval from the terminal
data/
  source/                Waite's book (public domain)
  index.json             the generated index (rebuilt on every build)
```

---

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local     # then paste your Gemini key into .env.local (optional)
npm run dev                    # open http://localhost:3000
```

To see the exact prompt sent to the model, add `LOG_PROMPTS=1` to
`.env.local` and watch the terminal.

---

## Deploy to Vercel (your steps)

1. **Get a free Gemini key**: go to <https://aistudio.google.com/apikey>, sign
   in with a Google account, and click *Create API key*. No card is needed for
   the free tier. Keep the key private.
2. **Import the repo into Vercel**: at <https://vercel.com/new>, choose
   *Import Git Repository*, pick `tarot-rag` (grant Vercel access to it if it
   isn't listed). Vercel detects Next.js; leave the build settings as they are.
3. **Add the key** before clicking *Deploy*: open *Environment Variables* and
   add `GEMINI_API_KEY` with your key. Optional extras:
   - `GEMINI_MODEL` (default `gemini-flash-latest`)
   - `RATE_LIMIT_MAX` (default `5`) and `RATE_LIMIT_WINDOW_MINUTES` (default `10`)
4. **Deploy.** You get a URL like `tarot-rag-yourname.vercel.app`. Every push
   to `main` redeploys automatically.
5. If you add or change a variable later: *Project Settings → Environment
   Variables*, then *Deployments → ⋯ → Redeploy* so it takes effect.

Without a key the app still works and shows "Written from a template" under
each reading.

---

## Things to know

- **Free-tier limits.** Gemini's free tier has per-minute and per-day request
  limits (see your usage in Google AI Studio). When they're reached, readings
  fall back to the template until the quota resets. Google may use free-tier
  prompts to improve its products, so the questions people type are not
  private to you; the page doesn't collect anything else.
- **Rate limit.** Each visitor gets 5 readings per 10 minutes. This is stored
  in memory, so it's best effort on serverless (see `lib/rateLimit.ts` for how
  to make it strict with Upstash Redis).
- **Disclaimer.** The page states that readings are for entertainment and
  reflection only. Keep it if you publish the app.
- **Ideas to extend it:** a Celtic Cross spread (Waite describes it in the
  same book), dense embeddings, card images (the 1909 Rider–Waite–Smith
  artwork is public domain in the US), or streaming the reading word by word.

## Credits and licence

Card meanings: A.E. Waite, *The Pictorial Key to the Tarot* (1911), from
[Project Gutenberg](https://www.gutenberg.org/ebooks/43548); public domain in
the US. Code: MIT licence (see `LICENSE`).
