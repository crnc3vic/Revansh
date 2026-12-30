import { type Input, input, type Lang, mix, type Rng, randInt, type Skill, sameWord } from "@gamerr/kit";
import { type Noun, nouns } from "@gamerr/kit/nouns";
import {
  BOILER,
  checkClue,
  clueId,
  clueNow,
  guessersOf,
  guessId,
  mayStop,
  NOBODY,
  numberId,
  numbersFor,
  playerAt,
  type State,
  sideOf,
  voteOf,
} from "./sim/index.ts";

/** How often a bot guesses without thinking. */
const CARELESS: Record<Skill, number> = { easy: 0.5, normal: 0.4, hard: 0.2 };
/** How many of the five clues of a word a bot can think of. */
const KNOWS: Record<Skill, number> = { easy: 2, normal: 3, hard: 4 };

const byId = new Map<string, Noun>();
const nounOf = (id: string, lang: Lang): Noun => {
  if (!byId.has(id)) for (const n of nouns(lang)) byId.set(n.id, n);
  return byId.get(id) as Noun;
};

const hints = (noun: Noun) => [...noun.kinds, ...noun.clues];

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me || me.side !== state.side) return input({});
  const mood = mix(state.rng.s, seat, state.turn, state.opened);
  if (state.phase === "clue" && me.giver) {
    // A person who is away may be back in a moment.
    if (state.age < (me.bot ? 5 + mood * 5 : 20)) return input({});
    if (state.word) return input({ actions: [{ type: "choice", id: numberId(state), value: numberFor(state) - 1 }] });
    return input({ actions: [{ type: "text", id: clueId(state), value: bestClue(state, skill) }] });
  }
  if (state.phase !== "guess" || me.giver) return input({});
  const mine = voteOf(state, seat);
  if (mine !== undefined && state.age < 8 + mood * 4) return input({});
  const friends = guessersOf(state, me.side).filter((s) => playerAt(state, s)?.bot !== true && s !== seat);
  if (friends.length > 0 && state.clock > 12) {
    // People decide. A bot only agrees with most of them.
    const votes = friends.map((s) => voteOf(state, s)).filter((t): t is number => t !== undefined);
    const top = votes.find((t) => votes.filter((o) => o === t).length * 2 > friends.length);
    return top === undefined || top === mine ? input({}) : choose(state, top);
  }
  // Bots that disagree would wait for the clock, so the later one gives in.
  const [lead] = state.votes;
  if (mine !== undefined) return lead && lead.tile !== mine ? choose(state, lead.tile) : input({});
  if (state.age < 2.5 + mood * 3) return input({});
  return choose(state, guess(state, skill, mood, rng));
}

const choose = (state: Readonly<State>, tile: number) =>
  input({ actions: [{ type: "card", id: guessId(state), card: tile < 0 ? "" : (state.tiles[tile]?.id as string) }] });

/** How strongly a clue points to a word, 0 when not at all. `noun` is the clue itself, when it is a thing that we know. */
function pull(state: Readonly<State>, clue: string, noun: Noun | undefined, tile: number, depth: number): number {
  const { lang } = state;
  const { clues, kinds } = nounOf(state.tiles[tile]?.id as string, lang);
  const at = [...kinds, ...clues.slice(0, depth)].findIndex((c) => sameWord(c, clue, lang));
  if (at >= 0) return 10 - at;
  return noun ? noun.clues.filter((c) => clues.some((o) => sameWord(o, c, lang))).length : 0;
}

/** Only from what is open, and from the clue. */
function guess(state: Readonly<State>, skill: Skill, mood: number, rng: Rng): number {
  const clue = clueNow(state);
  const closed = state.tiles.flatMap((t, i) => (t.open ? [] : [i]));
  if (!clue) return closed[0] as number;
  if (mayStop(state) && state.opened >= clue.number) return -1;
  const noun = nouns(state.lang).find((n) => sameWord(n.word, clue.word, state.lang));
  const ideas = closed
    .map((tile) => ({ tile, pull: pull(state, clue.word, noun, tile, KNOWS[skill]) }))
    .filter((i) => i.pull > 0)
    .sort((a, b) => b.pull - a.pull || a.tile - b.tile);
  const careless = mix(state.rng.s, state.turn, Math.floor(mood * 100)) < CARELESS[skill];
  if (ideas[0] && !careless) return ideas[0].tile;
  if (mayStop(state)) return -1;
  return closed[randInt(rng, closed.length)] as number;
}

/** The clue that fits most of our words. One that also fits the others' words, or the boiler, costs. */
function bestClue(state: Readonly<State>, skill: Skill): string {
  const { lang, side } = state;
  const closed = state.tiles.filter((t) => !t.open).map((t) => ({ mark: t.mark, noun: nounOf(t.id, lang) }));
  const values = new Map<string, number>();
  for (const { mark, noun } of closed)
    [...noun.kinds, ...noun.clues.slice(0, KNOWS[skill])].forEach((clue, i) => {
      const worth = mark === side ? 10 - i : mark === BOILER ? -30 : mark === NOBODY ? -7 : -12;
      values.set(clue, (values.get(clue) ?? 0) + worth);
    });
  const given = state.clues.map((c) => c.word);
  const best = [...values]
    .filter(([clue]) => !given.includes(clue))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .find(([clue]) => checkClue(state, clue) === null);
  return best?.[0] ?? "abrakadabra";
}

function numberFor(state: Readonly<State>): number {
  const fits = state.tiles.filter(
    (t) =>
      !t.open &&
      t.mark === sideOf(state, state.players.find((p) => p.giver && p.side === state.side)?.seat as number) &&
      hints(nounOf(t.id, state.lang)).includes(state.word ?? ""),
  ).length;
  return Math.max(1, Math.min(numbersFor(state), fits));
}
