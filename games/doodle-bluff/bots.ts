import { input, mix, NO_INPUT, type Rng, rand, randInt, type Skill } from "@gamerr/kit";
import {
  artistOf,
  choicesFor,
  drawId,
  duelId,
  duelOpen,
  PIECE,
  pickId,
  pieceOf,
  playerAt,
  type State,
  secret,
  voteId,
  writeId,
  writers,
} from "./sim/index.ts";
import { drawingOf } from "./sim/parts.ts";
import { RULES } from "./sim/rules.ts";

/** The chance to recognise a finished drawing, how far shapes are bent, and points drawn in a second. */
const SKILL: Record<Skill, { sees: number; bend: number; pace: number }> = {
  easy: { sees: 0.08, bend: 0.05, pace: 9 },
  normal: { sees: 0.14, bend: 0.03, pace: 12 },
  hard: { sees: 0.28, bend: 0.015, pace: 16 },
};

/** Below this much ink nobody can recognise much. */
const POOR = 60;
/** Lines that a bot keeps for the vote. */
const KEPT = 2;

/**
 * A bot cannot see or joke by itself. It draws the doodle of its secret, takes a title from the pack, and
 * recognises a drawing by chance. Everything else is a guess among the titles on its own phone.
 */
export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng) {
  const me = playerAt(state, seat);
  if (!me) return NO_INPUT;
  const mood = (n: number) => mix(state.salt, seat, n);
  const tap = (id: string, value: number) => input({ actions: [{ type: "choice", id, value }] });
  const sees = SKILL[skill].sees * (state.page.ink < POOR ? 1 / 3 : 1);
  const artist = artistOf(state) === seat;
  switch (state.phase) {
    case "pick":
      if (!artist || state.age < 1.5 + mood(1) * 1.5) break;
      return tap(pickId(state), mood(2) < 0.5 ? 0 : 1);
    case "draw": {
      if (artist) return draw(state, seat, skill);
      if (me.title !== null || me.sends >= RULES.sends || state.age < 8 + mood(3) * 12) break;
      const value = state.lies[writers(state).indexOf(me)];
      return input({ actions: [{ type: "text", id: writeId(state, me), value: value as string }] });
    }
    case "vote": {
      if (artist) return draw(state, seat, skill);
      if (me.vote !== null || state.age < 5 + mood(4) * 7) break;
      const choices = choicesFor(state, seat);
      const right = choices.findIndex((i) => state.cards[i]?.truth);
      return tap(voteId(state), rand(rng) < sees ? right : randInt(rng, choices.length));
    }
    case "duel": {
      if (!duelOpen(state) || me.vote !== null || !state.duel.tied.includes(seat)) break;
      if (state.age < RULES.duelRead + 1.5 + mood(5) * 6) break;
      const right = state.cards.findIndex((c) => c.truth);
      return tap(duelId(state), rand(rng) < sees ? right : randInt(rng, state.cards.length));
    }
  }
  return NO_INPUT;
}

/** Draws the doodle with a human hand: its own size, tilt and trembling. The last lines wait for the vote. */
function draw(state: Readonly<State>, seat: number, skill: Skill) {
  const { page, phase, age } = state;
  const { bend, pace } = SKILL[skill];
  const mood = (n: number) => mix(state.salt, seat, n);
  const voting = phase === "vote";
  if (voting && (state.extra >= KEPT || age < 2.5 + state.extra * 2.5) && !midLine(state)) return NO_INPUT;
  // A finger does not draw every step.
  const due = Math.floor((Math.max(0, age - (voting ? 0 : 1)) * pace) / PIECE);
  if (!voting && page.pieces >= due) return NO_INPUT;
  const size = 0.86 + mood(11) * 0.12;
  const tilt = (mood(12) - 0.5) * 0.16;
  const all = drawingOf(secret(state).doodle);
  /** Every point is a little off, always in the same way. */
  const byHand = (points: readonly number[], n: number) =>
    points.map((_, i) => {
      const k = i - (i % 2);
      const x = (points[k] as number) - 0.5;
      const y = (points[k + 1] as number) - 0.5;
      const px = (x + Math.sin(y * 6 + mood(13) * 6) * bend) * size;
      const py = (y + Math.sin(x * 6 + mood(14) * 6) * bend) * size;
      const at = i % 2 === 0 ? px * Math.cos(tilt) - py * Math.sin(tilt) : px * Math.sin(tilt) + py * Math.cos(tilt);
      // The last point of a piece is the first of the next, so both must tremble alike.
      const shake = mix(state.salt, n * PIECE * 2 + i) - 0.5;
      return Math.min(1, Math.max(0, 0.5 + at + shake * 0.008));
    });
  // Somebody else began this page, and their phone dropped. Leave a real drawing alone, and replace a mere start.
  const [x, y] = byHand(all[0] as number[], 0) as [number, number];
  const first = page.strokes[0];
  if (first && (first[0] !== x || first[1] !== y))
    return !voting && page.ink < POOR
      ? input({ actions: [{ type: "stroke", id: drawId(state), points: [] }] })
      : NO_INPUT;
  const piece = pieceOf(voting ? all : all.slice(0, -KEPT), page.pieces);
  if (!piece) return NO_INPUT;
  return input({ actions: [{ type: "stroke", id: drawId(state), points: byHand(piece, page.pieces) }] });
}

/** Whether a line that the bot began in the vote still goes on. */
function midLine(state: Readonly<State>): boolean {
  const begun = drawingOf(secret(state).doodle).slice(0, state.page.strokes.length);
  return state.extra > 0 && pieceOf(begun, state.page.pieces) !== null;
}
