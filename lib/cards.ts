/**
 * The 78 cards of the tarot deck.
 *
 * This file is the "card catalogue". It does NOT hold the long meanings from
 * Waite's book: those are parsed from the source text by the ingestion
 * pipeline (scripts/ingest.ts) and stored in data/index.json.
 *
 * What it does hold, for each card:
 *  - an id, name and place in the deck, so the parser can match book sections
 *    to cards (by number for the Major Arcana, by suit + rank for the Minor);
 *  - a few short, modern keywords for the upright and reversed card. These
 *    were written for this app (they are not Waite's words). Waite's
 *    vocabulary from 1911 can be archaic, so these keywords give the reading a
 *    plain-English anchor. They are indexed alongside Waite's text, so they
 *    take part in retrieval like any other passage.
 */

export type Suit = "wands" | "cups" | "swords" | "pentacles";

export type Rank =
  | "ace" | "two" | "three" | "four" | "five" | "six" | "seven"
  | "eight" | "nine" | "ten" | "page" | "knight" | "queen" | "king";

export interface Card {
  id: string; // e.g. "the-fool", "three-of-cups"
  name: string; // e.g. "The Fool", "Three of Cups"
  arcana: "major" | "minor";
  number?: number; // Major Arcana only: 0 (The Fool) to 21 (The World)
  suit?: Suit; // Minor Arcana only
  rank?: Rank; // Minor Arcana only
  upright: string[]; // modern keywords, card upright
  reversed: string[]; // modern keywords, card reversed
}

// ---------------------------------------------------------------------------
// Major Arcana: 22 cards, numbered 0 to 21 (Rider–Waite–Smith order).
// ---------------------------------------------------------------------------
const MAJORS: Array<[number, string, string[], string[]]> = [
  [0, "The Fool", ["new beginnings", "spontaneity", "leap of faith", "innocence", "adventure"], ["recklessness", "hesitation", "naivety", "holding back"]],
  [1, "The Magician", ["willpower", "skill", "resourcefulness", "manifestation", "focus"], ["manipulation", "untapped talent", "scattered energy", "trickery"]],
  [2, "The High Priestess", ["intuition", "mystery", "inner wisdom", "secrets", "stillness"], ["ignoring your intuition", "surface knowledge", "hidden agendas"]],
  [3, "The Empress", ["abundance", "nurturing", "creativity", "fertility", "comfort"], ["creative block", "dependence", "neglecting self-care"]],
  [4, "The Emperor", ["structure", "authority", "stability", "leadership", "protection"], ["rigidity", "control", "immaturity", "abuse of power"]],
  [5, "The Hierophant", ["tradition", "guidance", "institutions", "shared beliefs", "commitment"], ["rebellion", "questioning convention", "personal beliefs"]],
  [6, "The Lovers", ["love", "harmony", "partnership", "meaningful choice", "values"], ["disharmony", "imbalance", "a difficult choice", "misalignment"]],
  [7, "The Chariot", ["determination", "victory", "momentum", "self-discipline"], ["lack of direction", "obstacles", "conflict", "losing control"]],
  [8, "Strength", ["courage", "inner strength", "compassion", "patience", "gentle power"], ["self-doubt", "low energy", "raw emotion", "insecurity"]],
  [9, "The Hermit", ["solitude", "reflection", "inner guidance", "soul-searching"], ["isolation", "loneliness", "withdrawal", "avoiding reflection"]],
  [10, "Wheel of Fortune", ["cycles", "change", "destiny", "turning point", "luck"], ["resisting change", "setbacks", "bad luck", "breaking cycles"]],
  [11, "Justice", ["fairness", "truth", "cause and effect", "accountability", "balance"], ["unfairness", "dishonesty", "avoiding accountability"]],
  [12, "The Hanged Man", ["pause", "surrender", "new perspective", "letting go"], ["stalling", "resistance", "indecision", "needless sacrifice"]],
  [13, "Death", ["endings", "transformation", "transition", "clearing space"], ["resisting change", "stagnation", "fear of endings"]],
  [14, "Temperance", ["balance", "moderation", "patience", "healing", "purpose"], ["imbalance", "excess", "impatience", "realignment"]],
  [15, "The Devil", ["attachment", "temptation", "shadow self", "materialism"], ["release", "breaking free", "reclaiming power"]],
  [16, "The Tower", ["sudden change", "upheaval", "revelation", "awakening"], ["averting disaster", "fear of change", "delayed upheaval"]],
  [17, "The Star", ["hope", "renewal", "inspiration", "serenity", "faith"], ["discouragement", "lost faith", "disconnection"]],
  [18, "The Moon", ["illusion", "intuition", "the unconscious", "uncertainty", "dreams"], ["clarity returning", "released fear", "confusion lifting"]],
  [19, "The Sun", ["joy", "success", "vitality", "warmth", "positivity"], ["temporary sadness", "dimmed enthusiasm", "inner child"]],
  [20, "Judgement", ["awakening", "renewal", "reckoning", "inner calling", "rebirth"], ["self-doubt", "harsh self-judgement", "ignoring the call"]],
  [21, "The World", ["completion", "fulfilment", "wholeness", "travel", "achievement"], ["unfinished business", "lack of closure", "delays"]],
];

// ---------------------------------------------------------------------------
// Minor Arcana: 4 suits x 14 ranks = 56 cards.
// Each suit has a theme: Wands = action and passion, Cups = feelings and
// relationships, Swords = thoughts and conflict, Pentacles = work, money, body.
// ---------------------------------------------------------------------------
const RANKS: Rank[] = [
  "ace", "two", "three", "four", "five", "six", "seven",
  "eight", "nine", "ten", "page", "knight", "queen", "king",
];

const MINOR_KEYWORDS: Record<Suit, Array<[string[], string[]]>> = {
  wands: [
    [["inspiration", "new venture", "creative spark", "potential"], ["delays", "lack of motivation", "false start"]],
    [["planning", "future vision", "decisions", "discovery"], ["fear of the unknown", "poor planning", "playing it safe"]],
    [["expansion", "foresight", "progress", "looking ahead"], ["obstacles", "frustration", "lack of foresight"]],
    [["celebration", "home", "harmony", "milestone"], ["instability at home", "transition", "lack of support"]],
    [["competition", "conflict", "rivalry", "friction"], ["avoiding conflict", "resolution", "inner tension"]],
    [["recognition", "victory", "public praise", "confidence"], ["ego", "fall from grace", "lack of recognition"]],
    [["standing your ground", "perseverance", "defending your position"], ["giving up", "feeling overwhelmed", "exhaustion"]],
    [["swift action", "movement", "news", "momentum"], ["delays", "frustration", "waiting"]],
    [["resilience", "persistence", "last stretch", "boundaries"], ["fatigue", "defensiveness", "paranoia"]],
    [["burden", "responsibility", "hard work", "overload"], ["delegating", "releasing burdens", "burnout"]],
    [["enthusiasm", "exploration", "free spirit", "good news"], ["impatience", "lack of direction", "setbacks"]],
    [["energy", "passion", "adventure", "bold action"], ["haste", "scattered energy", "impulsiveness"]],
    [["confidence", "warmth", "determination", "vibrancy"], ["jealousy", "insecurity", "demanding"]],
    [["vision", "leadership", "entrepreneurship", "honesty"], ["impulsiveness", "high expectations", "overbearing"]],
  ],
  cups: [
    [["new feelings", "love", "compassion", "emotional opening"], ["blocked feelings", "emptiness", "repressed emotion"]],
    [["partnership", "connection", "mutual attraction", "unity"], ["imbalance", "broken communication", "tension"]],
    [["friendship", "celebration", "community", "joy"], ["overindulgence", "gossip", "isolation"]],
    [["apathy", "contemplation", "reevaluation", "missed offers"], ["renewed interest", "acceptance", "new awareness"]],
    [["loss", "grief", "regret", "disappointment"], ["acceptance", "moving on", "forgiveness"]],
    [["nostalgia", "childhood", "memories", "kindness"], ["living in the past", "moving forward", "independence"]],
    [["choices", "wishful thinking", "illusion", "imagination"], ["clarity", "decisiveness", "sobriety"]],
    [["walking away", "seeking deeper meaning", "letting go"], ["fear of change", "stagnation", "aimless drifting"]],
    [["contentment", "wishes fulfilled", "satisfaction", "gratitude"], ["smugness", "dissatisfaction", "materialism"]],
    [["harmony", "family", "lasting happiness", "emotional fulfilment"], ["broken home", "disconnection", "misaligned values"]],
    [["creative opportunity", "curiosity", "intuitive message", "sensitivity"], ["emotional immaturity", "creative block", "escapism"]],
    [["romance", "charm", "following the heart", "an offer"], ["moodiness", "unrealistic dreams", "jealousy"]],
    [["compassion", "emotional security", "intuition", "care"], ["insecurity", "codependence", "martyrdom"]],
    [["emotional balance", "diplomacy", "generosity", "calm"], ["moodiness", "manipulation", "emotional coldness"]],
  ],
  swords: [
    [["clarity", "breakthrough", "truth", "new idea"], ["confusion", "miscommunication", "clouded judgement"]],
    [["stalemate", "difficult decision", "avoidance", "truce"], ["information overload", "indecision", "lesser of two evils"]],
    [["heartbreak", "sorrow", "grief", "painful truth"], ["recovery", "releasing pain", "forgiveness"]],
    [["rest", "recovery", "contemplation", "retreat"], ["restlessness", "burnout", "returning to the world"]],
    [["conflict", "winning at a cost", "tension", "defeat"], ["reconciliation", "making amends", "past resentment"]],
    [["transition", "moving on", "calmer waters", "rite of passage"], ["emotional baggage", "unfinished business", "resisting change"]],
    [["strategy", "stealth", "deception", "going it alone"], ["coming clean", "conscience", "rethinking an approach"]],
    [["feeling trapped", "self-limiting beliefs", "restriction"], ["release", "new perspective", "freedom"]],
    [["anxiety", "worry", "sleepless nights", "overthinking"], ["hope", "reaching out", "despair easing"]],
    [["painful ending", "rock bottom", "betrayal", "closure"], ["recovery", "regeneration", "resisting an end"]],
    [["curiosity", "new ideas", "vigilance", "honest talk"], ["hasty words", "gossip", "all talk"]],
    [["ambition", "action", "drive", "speaking your mind"], ["recklessness", "impatience", "burning out"]],
    [["independence", "clear thinking", "direct communication", "boundaries"], ["coldness", "bitterness", "harsh words"]],
    [["intellect", "truth", "authority", "clear judgement"], ["misuse of power", "manipulation", "cruelty"]],
  ],
  pentacles: [
    [["new opportunity", "prosperity", "manifestation", "a solid start"], ["missed chance", "poor planning", "scarcity"]],
    [["balance", "juggling priorities", "adaptability", "time management"], ["overcommitted", "disorganisation", "financial stress"]],
    [["teamwork", "craft", "learning", "collaboration"], ["lack of teamwork", "mediocre work", "misalignment"]],
    [["saving", "security", "control", "holding on"], ["greed", "over-spending", "letting go of control"]],
    [["hardship", "worry about money", "feeling left out"], ["recovery", "help arrives", "improvement"]],
    [["generosity", "giving and receiving", "charity", "sharing"], ["strings attached", "debt", "one-sided giving"]],
    [["patience", "long-term view", "investment", "assessment"], ["impatience", "limited reward", "rethinking effort"]],
    [["skill", "diligence", "craftsmanship", "dedication"], ["perfectionism", "lack of focus", "uninspired work"]],
    [["self-sufficiency", "luxury", "independence", "reward"], ["overwork", "hustling", "superficial success"]],
    [["wealth", "family", "legacy", "long-term security"], ["family disputes", "financial loss", "instability"]],
    [["ambition", "study", "new skill", "manifestation"], ["procrastination", "lack of progress", "learning from failure"]],
    [["hard work", "routine", "reliability", "steady progress"], ["boredom", "feeling stuck", "laziness"]],
    [["nurturing", "practicality", "providing", "down-to-earth"], ["self-neglect", "work-home imbalance", "smothering"]],
    [["abundance", "security", "discipline", "success"], ["greed", "stubbornness", "financial loss"]],
  ],
};

const RANK_NAMES: Record<Rank, string> = {
  ace: "Ace", two: "Two", three: "Three", four: "Four", five: "Five",
  six: "Six", seven: "Seven", eight: "Eight", nine: "Nine", ten: "Ten",
  page: "Page", knight: "Knight", queen: "Queen", king: "King",
};

const SUIT_NAMES: Record<Suit, string> = {
  wands: "Wands", cups: "Cups", swords: "Swords", pentacles: "Pentacles",
};

/** Turn "The High Priestess" into "the-high-priestess". */
function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** The full deck, in a stable order: Major Arcana first, then the four suits. */
export const DECK: Card[] = [
  ...MAJORS.map(([number, name, upright, reversed]): Card => ({
    id: slugify(name),
    name,
    arcana: "major",
    number,
    upright,
    reversed,
  })),
  ...(Object.keys(MINOR_KEYWORDS) as Suit[]).flatMap((suit) =>
    RANKS.map((rank, i): Card => {
      const name = `${RANK_NAMES[rank]} of ${SUIT_NAMES[suit]}`;
      const [upright, reversed] = MINOR_KEYWORDS[suit][i];
      return { id: slugify(name), name, arcana: "minor", suit, rank, upright, reversed };
    }),
  ),
];

/** Look a card up by id. Throws if the id is unknown (a bug, not user error). */
export function getCard(id: string): Card {
  const card = DECK.find((c) => c.id === id);
  if (!card) throw new Error(`Unknown card id: ${id}`);
  return card;
}
