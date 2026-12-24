import { input, mix, type Rng, rand, type Skill } from "@gamerr/kit";
import {
  amounts,
  betId,
  duelId,
  duelOpen,
  guessId,
  isLast,
  type Player,
  playerAt,
  questionNow,
  type State,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/** How far a bot's idea of a number is off: 0.7 means that it is often half or double. */
const DOUBT: Record<Skill, number> = { easy: 0.9, normal: 0.6, hard: 0.4 };

/** How much a bot trusts the middle guess more than its own idea when it bets. */
const FOLLOWS: Record<Skill, number> = { easy: 0.6, normal: 0.4, hard: 0.15 };

/**
 * A bot cannot know a number. It has an idea, which is the answer with an error that depends on its skill. It
 * sends that idea. For its bets it also listens to the others: it goes a part of the way to the middle guess.
 */
export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng) {
  const me = playerAt(state, seat);
  if (!me) return input({});
  // The generator rests during a match, so a mood lasts for the whole question.
  const mood = (salt: number) => mix(state.rng.s, seat, salt + state.round * 10);
  const send = (id: string) => input({ actions: [{ type: "text", id, value: String(idea(state, skill, mood)) }] });
  switch (state.phase) {
    case "guess":
      if (me.guess !== null || state.age < 4 + mood(1) * 8) break;
      return send(guessId(state, me));
    case "bet": {
      if (me.stage > 3 || state.age < 3 + me.stage * 1.6 + mood(2) * 5) break;
      const value =
        me.stage < RULES.freeChips
          ? field(state, me, listen(state, idea(state, skill, mood), FOLLOWS[skill]), rng)
          : stake(state, me, rng);
      return input({ actions: [{ type: "choice", id: betId(state, me), value }] });
    }
    case "duel":
      if (!duelOpen(state) || me.guess !== null || !state.duel.tied.includes(seat)) break;
      if (state.age < RULES.duelRead + 3 + mood(3) * 6) break;
      return send(duelId);
  }
  return input({});
}

function idea(state: Readonly<State>, skill: Skill, mood: (salt: number) => number): number {
  const { answer, year, unit } = questionNow(state);
  // Two dice make small errors more likely than large ones.
  const error = (mood(4) + mood(5) - 1) * 2 * DOUBT[skill];
  if (year) return Math.min(2026, Math.max(1, Math.round(answer + error * 90)));
  const raw = answer * Math.exp(error);
  const two = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, raw))) - 1);
  const round = Math.max(1, Math.round(raw / two) * two);
  return unit === "%" ? Math.min(100, round) : round;
}

function listen(state: Readonly<State>, idea: number, part: number): number {
  const guesses = state.fields.flatMap((f) => (f.value === null ? [] : [f.value]));
  return idea ** (1 - part) * Math.max(1, guesses[guesses.length >> 1] ?? idea) ** part;
}

/** The first chip goes where the idea lies. The second goes there too, or next to it. */
function field(state: Readonly<State>, me: Readonly<Player>, idea: number, rng: Rng): number {
  const near = state.fields.filter((f) => f.value === null || f.value <= idea).length - 1;
  if (me.stage === 0) return near;
  const other = near + (rand(rng) < 0.5 ? 1 : -1);
  return rand(rng) < 0.4 || !state.fields[other] ? near : other;
}

/** The leader is careful at the end. Whoever is behind risks more. */
function stake(state: Readonly<State>, me: Readonly<Player>, rng: Rng): number {
  const choices = amounts(state, me).length;
  const leads = state.players.every((p) => p.bank <= me.bank);
  const nerve = isLast(state) ? (leads ? 0.35 : 1) : 0.6;
  return Math.min(choices - 1, Math.floor(rand(rng) * choices * nerve + (isLast(state) && !leads ? 1 : 0)));
}
