import { type Action, type Input, input, mix, type Rng, rand, randInt, type Skill, STEP, shuffle } from "@gamerr/kit";
import {
  activeSeat,
  type Card,
  canAccuse,
  canSabotage,
  duelId,
  isUsed,
  letterId,
  letters,
  mainId,
  type Player,
  playerAt,
  ruleId,
  type State,
  setupId,
  suspects,
  trapOf,
  victim,
  whoId,
  wordId,
  wordsNow,
} from "./sim/index.ts";
import { bit, broken, type RuleId, rulesFor } from "./sim/traps.ts";
import { CATEGORIES } from "./sim/words.ts";

interface Mind {
  /** How long it thinks about the log. */
  thoughts: number;
  /** How sure it must be before it accuses. */
  sure: number;
  /** How many words it compares before it types one. */
  words: number;
  /** How often it bets without thinking. */
  hasty: number;
}

const MINDS: Record<Skill, Mind> = {
  easy: { thoughts: 25, sure: 0.6, words: 1, hasty: 0.65 },
  normal: { thoughts: 40, sure: 0.55, words: 2, hasty: 0.55 },
  hard: { thoughts: 150, sure: 0.45, words: 3, hasty: 0.33 },
};

/** How often a bot plays a sabotage card when it could. */
const MEAN = 0.12;

/** Sees the log, its own trap, its own three options and what has been cracked. Never the traps of the others. */
export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return input({});
  const mind = MINDS[skill];
  const mood = (salt: number) => mix(state.luck, seat, salt, state.round * 100 + state.turn);
  /** True in one single step, for what takes thought. */
  const now = (time: number) => state.age >= time && state.age < time + STEP;
  const say = (...actions: Action[]) => input({ actions });
  switch (state.phase) {
    case "setup":
    case "again":
      if (!state.choosing.includes(seat) || state.age < 2 + mood(1) * 4) break;
      return say({ type: "choice", id: setupId(state), value: randInt(rng, me.offers.length) });
    case "ready":
      if (now(0.5 + mood(2) * 2)) return say(...sabotage(state, me, mood(3), rng));
      break;
    case "turn":
      if (seat !== activeSeat(state) || !now(Math.max(0.5, 3 + mood(4) * 6 - state.tries))) break;
      return say({ type: "text", id: wordId(state), value: think(state, me, mind, rng) });
    case "bet":
      if (seat === activeSeat(state)) break;
      if (now(1.2 + mood(5) * 3)) return say(tapOn(state, bet(state, me, mind, rng)));
      if (now(4.4) && !me.objects && doubts(state)) return say(tapOn(state, "object"));
      break;
    case "verdict":
      if (now(0.8 + mood(6) * 2.4) && canAccuse(state, me)) return say(...accuse(state, me, mind, rng));
      if (now(3.4)) return say(...sabotage(state, me, mood(3), rng));
      break;
    case "duel":
      if (!state.duel.tied.includes(seat) || !now(6 + mood(7) * 8)) break;
      return say({ type: "text", id: duelId(state, seat), value: lastWord(state, rng) });
  }
  return input({});
}

const tapOn = (state: Readonly<State>, card: string): Action => ({ type: "card", id: mainId(state), card });

/** What the log says about the traps of the others. */
interface Belief {
  /** How likely each trap is: by owner, then by rule. */
  of: Map<number, Map<RuleId, number>>;
  /** How likely somebody has this rule. */
  any(rule: RuleId): number;
}

/**
 * Tries many ways in which the traps could be dealt, and stays with those that explain the counts in the log.
 * The share of the time that a rule is with an owner is how likely it is.
 */
function believe(state: Readonly<State>, me: Readonly<Player>, thoughts: number, rng: Rng): Belief {
  const known = state.traps.filter((t) => t.owner === me.seat || t.cracked);
  const owners = suspects(state, me);
  const entries = state.log.flatMap((e, i) => {
    if (e.count === null) return [];
    const bits = broken(e.word, state.log[i - 1]?.word ?? null, state.lang);
    const explained = known.filter(
      (t) => t.owner !== e.seat && (!t.cracked || t.cracked.after > i) && bits & bit(t.rule),
    ).length;
    return [{ seat: e.seat, bits, left: e.count - explained }];
  });
  // The options that this bot left aside went to nobody else, unless traps were chosen again.
  const gone = new Set([...known.map((t) => t.rule), ...(state.again === 0 ? me.offers : [])]);
  const free = shuffle(
    rng,
    rulesFor(state.lang)
      .map((r) => r.id)
      .filter((r) => !gone.has(r)),
  );
  const guess = new Map(owners.map((owner, i) => [owner, free[i] as RuleId]));
  const missed = (owner: number, rule: RuleId) => me.misses.some((m) => m.owner === owner && m.rule === rule);
  const cost = () => {
    let sum = 0;
    for (const { seat, bits, left } of entries) {
      let hits = 0;
      for (const [owner, rule] of guess) if (owner !== seat && bits & bit(rule)) hits++;
      sum += Math.abs(hits - left);
    }
    for (const [owner, rule] of guess) if (missed(owner, rule)) sum += 3;
    return sum * 2.2;
  };
  const seen = new Map(owners.map((owner) => [owner, new Map<RuleId, number>()]));
  let present = cost();
  const warm = Math.floor(thoughts / 4);
  for (let i = 0; owners.length > 0 && i < thoughts; i++) {
    const owner = owners[randInt(rng, owners.length)] as number;
    const rule = free[randInt(rng, free.length)] as RuleId;
    const old = guess.get(owner) as RuleId;
    const other = owners.find((o) => guess.get(o) === rule);
    if (other !== undefined) guess.set(other, old);
    guess.set(owner, rule);
    const next = cost();
    if (next <= present || rand(rng) < Math.exp(present - next)) present = next;
    else {
      guess.set(owner, old);
      if (other !== undefined) guess.set(other, rule);
    }
    if (i < warm) continue;
    for (const [o, r] of guess) {
      const mine = seen.get(o) as Map<RuleId, number>;
      mine.set(r, (mine.get(r) ?? 0) + 1 / (thoughts - warm));
    }
  }
  return {
    of: seen,
    any: (rule) => [...seen.values()].reduce((sum, rules) => sum + (rules.get(rule) ?? 0), 0),
  };
}

/** How likely the word breaks nothing, as far as this bot can tell. */
function safety(state: Readonly<State>, belief: Belief, word: string, before: string | null): number {
  const bits = broken(word, before, state.lang);
  return rulesFor(state.lang).reduce(
    (safe, { id }) => (bits & bit(id) ? safe * (1 - Math.min(1, belief.any(id))) : safe),
    1,
  );
}

function think(state: Readonly<State>, me: Readonly<Player>, mind: Mind, rng: Rng): string {
  const letter = state.sabotage?.letter;
  const left = wordsNow(state).filter((w) => !isUsed(state, w) && (!letter || w[0] === letter));
  const some = shuffle(rng, left).slice(0, mind.words);
  if (some.length < 2) return some[0] ?? "";
  const belief = believe(state, me, mind.thoughts, rng);
  const before = state.log.at(-1)?.word ?? null;
  const safe = new Map(some.map((w) => [w, safety(state, belief, w, before)]));
  return some.reduce((a, b) => ((safe.get(b) as number) > (safe.get(a) as number) ? b : a));
}

function bet(state: Readonly<State>, me: Readonly<Player>, mind: Mind, rng: Rng): "clean" | "trapped" {
  const word = state.word as string;
  const before = state.log.at(-1)?.word ?? null;
  const mine = trapOf(state, me.seat);
  if (mine && !mine.cracked && broken(word, before, state.lang) & bit(mine.rule)) return "trapped";
  if (rand(rng) < mind.hasty) return rand(rng) < 0.5 ? "clean" : "trapped";
  return safety(state, believe(state, me, mind.thoughts, rng), word, before) >= 0.5 ? "clean" : "trapped";
}

/**
 * A bot cannot judge every word, and its list is not complete. So it objects only when the word belongs to
 * another category, or when a person objects to a word that is not on the list.
 */
function doubts(state: Readonly<State>): boolean {
  const word = state.word as string;
  if (wordsNow(state).includes(word)) return false;
  return state.players.some((p) => p.objects) || CATEGORIES.some((c) => c.words[state.lang].includes(word));
}

function accuse(state: Readonly<State>, me: Readonly<Player>, mind: Mind, rng: Rng): Action[] {
  let best = { owner: -1, rule: "L01" as RuleId, chance: 0 };
  for (const [owner, rules] of believe(state, me, mind.thoughts, rng).of)
    for (const [rule, chance] of rules) if (chance > best.chance) best = { owner, rule, chance };
  if (best.chance < mind.sure) return [];
  return [
    ...(me.sheet ? [] : [tapOn(state, "accuse")]),
    { type: "choice", id: whoId(state, me), value: suspects(state, me).indexOf(best.owner) },
    { type: "card", id: ruleId(state, best.owner), card: best.rule },
    { type: "card", id: ruleId(state, best.owner), card: "" },
  ];
}

/** Never against somebody who is behind. */
function sabotage(state: Readonly<State>, me: Readonly<Player>, mood: number, rng: Rng): Action[] {
  const target = playerAt(state, victim(state) ?? -1);
  if (!target || mood > MEAN || !canSabotage(state, me) || target.score < me.score) return [];
  const card = me.cards[randInt(rng, me.cards.length)] as Card;
  if (card !== "jinx") return [tapOn(state, card)];
  const open = letters(state);
  const letter = open[randInt(rng, open.length)];
  if (!letter) return [];
  const id = letterId(state);
  return [tapOn(state, "jinx"), { type: "card", id, card: letter }];
}

function lastWord(state: Readonly<State>, rng: Rng): string {
  const { rules } = state.duel;
  return shuffle(rng, wordsNow(state)).find((w) => rules.every((r) => !(broken(w, null, state.lang) & bit(r)))) ?? "";
}
