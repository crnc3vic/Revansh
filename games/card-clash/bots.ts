import { type Input, input, mix, NO_INPUT, type Rng, type Skill } from "@gamerr/kit";
import {
  canKnock,
  copiesOf,
  dealId,
  distance,
  hourOf,
  inReach,
  isStanding,
  type Player,
  playerAt,
  type State,
} from "./sim/index.ts";

interface Level {
  /** Seconds to see what happened and to find a card, shortest and longest. */
  react: [number, number];
  /** Chance to notice that a card can be knocked, and the same when it is a last card. */
  sees: number;
  seesLast: number;
  /** Chance to think about which card to play, instead of taking any. */
  thinks: number;
  plans: boolean;
}

const LEVELS: Record<Skill, Level> = {
  easy: { react: [1.2, 2.6], sees: 0.2, seesLast: 0.45, thinks: 0.1, plans: false },
  normal: { react: [1.1, 2.3], sees: 0.28, seesLast: 0.55, thinks: 0.2, plans: false },
  hard: { react: [0.8, 1.8], sees: 0.47, seesLast: 0.75, thinks: 0.53, plans: true },
};

export function bot(state: Readonly<State>, seat: number, skill: Skill, _rng: Rng): Input {
  const me = playerAt(state, seat);
  if (state.phase !== "play" || !me || me.hand.length === 0) return NO_INPUT;
  const level = LEVELS[skill];
  const mood = (salt: number) => mix(state.seed, state.turn, seat, salt);
  const [soon, late] = level.react;
  if (state.beatLength - state.beat < soon + (late - soon) * mood(1)) return NO_INPUT;
  const tap = (card: number) => input({ actions: [{ type: "card", id: dealId(state), card: String(card) }] });

  const matches = me.hand.filter((c) => canKnock(state, seat, c));
  // A real match first. The cuckoo is worth keeping for somebody's last card.
  const match = matches.find((c) => hourOf(state, c) > 0) ?? matches[0];
  if (isStanding(state)) return match !== undefined && mood(2) < level.seesLast ? tap(match) : NO_INPUT;
  const cheap = match !== undefined && (hourOf(state, match) > 0 || me.hand.length <= 2);
  if (cheap && mood(2) < level.sees) return tap(match);

  // A card that would knock is not one to get ready: a tap on it knocks.
  const cards = me.hand.filter((c) => inReach(state, c) && !matches.includes(c));
  if (cards.length === 0) return NO_INPUT;
  const thinks = mood(3) < level.thinks;
  const value = (card: number) =>
    thinks ? worth(state, me, card, level.plans) : mix(state.seed, state.turn, seat, card + 10);
  const best = cards.reduce((a, b) => (value(b) > value(a) ? b : a));
  return best === me.ready ? NO_INPUT : tap(best);
}

/** How good it is to play this card next. The nearest card goes first, so near is good. */
function worth(state: Readonly<State>, me: Readonly<Player>, card: number, plans: boolean): number {
  const near = -distance(state, card) + (hourOf(state, card) === 0 ? -2.5 : 0);
  if (!plans) return near;
  const others = me.hand.filter((c) => c !== card);
  // Before the last two cards, keep the one that fewest rivals can match.
  const keeps = others.length === 1 ? -0.8 * hidden(state, me, others[0] as number) : 0;
  // Keep a card that can stop a rival whose last card is known.
  const guards = state.players.some(
    (p) => p !== me && p.hand.length <= 2 && p.seen.some((c) => hourOf(state, c) === hourOf(state, card)),
  );
  return near + 0.15 * hidden(state, me, card) + keeps - (guards && me.hand.length > 2 ? 2 : 0);
}

/** Cards of the same hour that are neither gone nor in my hand. */
function hidden(state: Readonly<State>, me: Readonly<Player>, card: number): number {
  const hour = hourOf(state, card);
  if (hour === 0) return 2;
  const same = (c: number) => hourOf(state, c) === hour;
  return copiesOf(state) - state.gone.filter(same).length - me.hand.filter(same).length;
}
