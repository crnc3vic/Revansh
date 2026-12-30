import {
  type Drawing,
  type Input,
  input,
  mix,
  NO_INPUT,
  type Rng,
  rand,
  readDoodle,
  type Skill,
  STEP,
} from "@gamerr/kit";
import { DOODLES, resemblance, wordIn } from "@gamerr/kit/doodles";
import { clue, drawId, guessId, type Player, type Side, type State, secret, sideOf, voteId } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { hasVoted, judgeId, others, paintId, type Sheet, type Show, showWords } from "./sim/show.ts";
import { plain } from "./sim/words.ts";

/**
 * `quiet` is the share of the round before the first guess, so that people can be faster. `think` is the seconds between two ideas, `doubt` how blurred the bot sees, `sure` how alike a page and a
 * word must look before it dares to guess, `shake` the trembling of its hand, `bend` how far
 * its shapes are off, `pace` points a second.
 */
const SKILL = {
  easy: { quiet: 0.42, think: 10, doubt: 1.4, sure: 0.8, shake: 0.007, bend: 0.085, pace: 9 },
  normal: { quiet: 0.38, think: 9.5, doubt: 1.3, sure: 0.8, shake: 0.005, bend: 0.05, pace: 12 },
  hard: { quiet: 0.25, think: 6.5, doubt: 0.75, sure: 0.74, shake: 0.003, bend: 0.02, pace: 16 },
} as const;

const PIECE = 5;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  if (state.phase === "paint") return paint(state, seat, skill);
  if (state.phase === "judge") return judge(state, seat, rng);
  if (state.phase !== "draw" && state.phase !== "votes") return NO_INPUT;
  const side = sideOf(state, seat);
  if (side !== null) return state.phase === "draw" ? draw(state, seat, side, skill) : NO_INPUT;
  const me = state.players.find((p) => p.seat === seat) as Player;
  if (me.solvedAt !== null) return me.vote === null ? vote(state, me, rng) : NO_INPUT;
  return state.phase === "draw" ? guess(state, me, skill, rng) : NO_INPUT;
}

const draw = (state: Readonly<State>, seat: number, side: Side, skill: Skill): Input =>
  sketch(state, seat, skill, state.pages[side], drawId(state), readDoodle(secret(state).doodle));

/** Both things of the show, one beside the other. */
function paint(state: Readonly<State>, seat: number, skill: Skill): Input {
  const show = state.show as Show;
  const sheet = show.sheets.find((s) => s.seat === seat) as Sheet;
  const strokes = showWords(show).flatMap((word, i) =>
    readDoodle(word.doodle).map((line) => line.map((v, k) => (k % 2 === 0 ? v * 0.56 + i * 0.44 : v * 0.56 + 0.22))),
  );
  return sketch(state, seat, skill, sheet, paintId(show), strokes);
}

/** Bots have no taste, so they take any picture that has something on it. */
function judge(state: Readonly<State>, seat: number, rng: Rng): Input {
  const show = state.show as Show;
  if (hasVoted(show, seat) || RULES.show.judgeSeconds - state.left < 3 + mix(state.salt, seat, 31) * 5) return NO_INPUT;
  const options = others(show, seat).flatMap((s, value) => (s.ink > 0 ? [value] : []));
  const value = options[Math.floor(rand(rng) * options.length)] ?? 0;
  return input({ actions: [{ type: "choice", id: judgeId(show), value }] });
}

/** Draws doodles with their own size, place, direction and order, with a human hand. */
function sketch(
  state: Readonly<State>,
  seat: number,
  skill: Skill,
  page: Readonly<Drawing>,
  id: string,
  doodle: number[][],
): Input {
  const { shake, bend, pace } = SKILL[skill];
  const mood = (n: number) => mix(state.salt, seat, n);
  const time = state.elapsed - 1.2 - mood(1) * 1.8;
  const due = Math.floor((time * pace * (0.8 + mood(2) * 0.4)) / PIECE);
  if (page.pieces >= due) return NO_INPUT;
  let strokes = doodle;
  // Some begin with the last detail.
  if (mood(3) < 0.35) strokes = strokes.reverse();
  // Some forget a detail, but never a big line.
  if (strokes.length > 4) strokes = strokes.filter((s, i) => s.length > 30 || mix(state.salt, seat, i, 3) > bend * 2.4);
  const size = 0.62 + mood(4) * 0.3;
  const tilt = (mood(5) - 0.5) * 0.4;
  const flip = mood(6) < 0.4 ? -1 : 1;
  const wide = 0.75 + mood(7) * 0.5;
  const cx = 0.5 + (mood(8) - 0.5) * 0.08;
  const cy = 0.5 + (mood(9) - 0.5) * 0.08;
  const place = (x: number, y: number, n: number): [number, number] => {
    // Nobody's lines are quite where they should be.
    const px = (x - 0.5 + Math.sin(y * 5 + mood(10) * 6) * bend) * size * wide * flip;
    const py = (y - 0.5 + Math.sin(x * 5 + mood(11) * 6) * bend) * size;
    return [
      cx + px * Math.cos(tilt) - py * Math.sin(tilt) + (mix(state.salt, seat, n, 1) - 0.5) * 2 * shake,
      cy + px * Math.sin(tilt) + py * Math.cos(tilt) + (mix(state.salt, seat, n, 2) - 0.5) * 2 * shake,
    ];
  };
  // Someone else began this page, and their phone dropped. Leave a real drawing alone, and replace a mere start.
  const first = strokes[0] as number[];
  const [x0, y0] = place(first[0] as number, first[1] as number, 0);
  const ink = page.strokes[0];
  if (ink && (ink[0] !== x0 || ink[1] !== y0))
    return page.ink < 60 ? input({ actions: [{ type: "stroke", id, points: [] }] }) : NO_INPUT;
  // Piece number `page.pieces` comes next. Pieces of one stroke overlap by a point, as from a phone.
  let skip = page.pieces;
  let n = 0;
  for (const line of strokes) {
    const count = line.length / 2;
    const parts = Math.max(1, Math.ceil((count - 1) / PIECE));
    if (skip >= parts) {
      skip -= parts;
      n += count;
      continue;
    }
    const from = skip * PIECE;
    const points: number[] = [];
    for (let i = from; i <= Math.min(count - 1, from + PIECE); i++)
      points.push(...place(line[i * 2] as number, line[i * 2 + 1] as number, n + i));
    return input({ actions: [{ type: "stroke", id, points }] });
  }
  return NO_INPUT;
}

/** Looks at both pages every few seconds and names what they resemble. It never sees the word. */
function guess(state: Readonly<State>, me: Player, skill: Skill, rng: Rng): Input {
  const { quiet, think, doubt, sure } = SKILL[skill];
  const beat = (t: number) => Math.floor(t / think + mix(state.salt, me.seat, 20));
  if (beat(state.elapsed) === beat(state.elapsed - STEP) || state.elapsed < quiet * state.drawSeconds) return NO_INPUT;
  // Nothing is drawn yet, so there is nothing to blurt about.
  if (state.pages.every((p) => p.ink === 0)) return NO_INPUT;
  const [left, right] = state.pages.map(resemblance) as [number[], number[]];
  const pattern = clue(state);
  let best = "";
  let score: number = sure - 0.2 * (state.elapsed / state.drawSeconds);
  for (const [i, item] of DOODLES.entries()) {
    const word = wordIn(item, state.lang);
    const fits =
      word.length === pattern.length && pattern.every((c, k) => (c === null ? word[k] !== " " : word[k] === c));
    // People do not count letters at first. They blurt.
    if (!fits && (state.elapsed > state.drawSeconds * 0.4 || rand(rng) < 0.6)) continue;
    if (me.tried.includes(plain(word))) continue;
    const s = Math.max(left[i] as number, right[i] as number) + (rand(rng) - 0.5) * 2 * doubt;
    if (s > score) {
      score = s;
      best = word;
    }
  }
  return best ? input({ actions: [{ type: "text", id: guessId(state), value: best }] }) : NO_INPUT;
}

/** Names the page that looks more like the word, after a moment. */
function vote(state: Readonly<State>, me: Player, rng: Rng): Input {
  const wait = 0.8 + mix(state.salt, me.seat, 30) * 1.4;
  const since =
    state.elapsed - (me.solvedAt as number) + (state.phase === "votes" ? RULES.voteSeconds - state.left : 0);
  if (since < wait) return NO_INPUT;
  const at = state.words[state.round] as number;
  const [left, right] = state.pages.map((p) => (resemblance(p)[at] as number) + rand(rng) * 0.18) as [number, number];
  return input({ actions: [{ type: "choice", id: voteId(state), value: left > right ? 0 : 1 }] });
}
