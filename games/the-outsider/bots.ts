import {
  type Drawing,
  type Input,
  inLang,
  input,
  mix,
  NO_INPUT,
  type Rng,
  rand,
  randInt,
  readDoodle,
  type Skill,
} from "@gamerr/kit";
import { DOODLES, resemblance } from "@gamerr/kit/doodles";
import {
  drawer,
  guessId,
  lineId,
  others,
  outsider,
  type Player,
  playerAt,
  type State,
  suspectId,
  turns,
  voteId,
  word,
} from "./sim/index.ts";
import { WORDS, wordOf } from "./sim/words.ts";

/** How far shapes are bent, points drawn in a second, how blurred the picture looks, and how often a vote is right. */
const SKILL: Record<Skill, { bend: number; pace: number; blur: number; nose: number }> = {
  easy: { bend: 0.05, pace: 9, blur: 0.8, nose: 0.05 },
  normal: { bend: 0.03, pace: 12, blur: 0.65, nose: 0.1 },
  hard: { bend: 0.015, pace: 15, blur: 0.4, nose: 0.25 },
};

/** Points that a bot sends at once. */
const PIECE = 4;

/** What anybody adds when the picture seems finished: ground, grass, a cloud, a sun, a bird, a hill. */
const EXTRAS = readDoodle(
  "S 6,93 30,90 55,94 94,91;L 8,97 12,86 16,97 21,85 26,97 31,87 36,97;S 10,20 14,10 24,12 32,6 38,16 34,22 10,20;O 86,14,8;L 72,18 78,12 83,18 88,12 94,18;S 60,97 72,86 84,86 97,97",
);

type Mood = (n: number) => number;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return NO_INPUT;
  const mood: Mood = (n) => mix(state.salt, seat, n);
  switch (state.phase) {
    case "draw":
      if (seat === drawer(state)) return state.resting ? NO_INPUT : draw(state, seat, skill);
      return wonder(state, me, skill, mood);
    case "talk":
      if (!me.ready && state.age > 6 + mood(1) * 12)
        return input({ actions: [{ type: "card", id: suspectId(state), card: "" }] });
      return wonder(state, me, skill, mood);
    case "vote": {
      if (me.vote !== null || state.age < 2 + mood(2) * 5) return NO_INPUT;
      const value = others(state, seat).findIndex((p) => p.seat === suspicion(state, me, skill, mood));
      return input({ actions: [{ type: "choice", id: voteId(state), value }] });
    }
    case "guess":
      if (seat !== outsider(state) || state.age < 5 + mood(3) * 5) return NO_INPUT;
      return input({ actions: [{ type: "text", id: guessId(state), value: guess(state, skill, rng) }] });
    default:
      return NO_INPUT;
  }
}

/** Whom this bot will vote for. A good nose is right more often, everybody else follows a feeling. */
function suspicion(state: Readonly<State>, me: Player, skill: Skill, mood: Mood): number {
  const hidden = outsider(state);
  if (me.seat !== hidden && mood(10) < SKILL[skill].nose) return hidden;
  const all = others(state, me.seat);
  return (all[Math.floor(mood(11) * all.length)] as Player).seat;
}

/** Marks its suspect at some moment of the second half or the talk. */
function wonder(state: Readonly<State>, me: Player, skill: Skill, mood: Mood): Input {
  const later =
    state.phase === "talk" ? state.age > mood(12) * 8 : state.turn >= turns(state) * (0.55 + mood(12) * 0.5);
  if (me.suspect !== null || !later) return NO_INPUT;
  return input({ actions: [{ type: "card", id: suspectId(state), card: `${suspicion(state, me, skill, mood)}` }] });
}

function draw(state: Readonly<State>, seat: number, skill: Skill): Input {
  const { pace } = SKILL[skill];
  const due = (state.age - 1.2 - mix(state.salt, state.turn, 1) * 2.5) * pace;
  const begun = state.page.strokes.length > state.before;
  const line = lineFor(state, seat, skill);
  const have = begun ? (state.page.strokes.at(-1) as number[]).length / 2 : 0;
  const at = begun ? place(line, state.page.strokes.at(-1) as number[]) : 0;
  const count = line.length / 2;
  if (begun && at >= count - 1) return input({ actions: [{ type: "card", id: lineId(state), card: "" }] });
  if (due < Math.min(count, have + PIECE)) return NO_INPUT;
  return input({
    actions: [
      { type: "stroke", id: lineId(state), points: line.slice(at * 2, (Math.min(count - 1, at + PIECE) + 1) * 2) },
    ],
  });
}

/** How many points of its line are on the page. Points that lie too close together were dropped. */
function place(line: readonly number[], drawn: readonly number[]): number {
  const [x, y] = [drawn.at(-2), drawn.at(-1)];
  for (let i = line.length - 2; i >= 0; i -= 2) if (line[i] === x && line[i + 1] === y) return i / 2;
  return line.length / 2;
}

/** The line of the last turn that was asked for. A bot sends it in pieces, and it stays the same for the whole turn. */
let last: { key: string; line: number[] } = { key: "", line: [] };

function lineFor(state: Readonly<State>, seat: number, skill: Skill): number[] {
  const key = `${state.salt} ${state.turn} ${seat} ${skill} ${state.before}`;
  if (last.key !== key) last = { key, line: plan(state, seat, skill) };
  return last.line;
}

/** The part of the thing that is missing most. The outsider goes by what the picture looks like so far. */
function plan(state: Readonly<State>, seat: number, skill: Skill): number[] {
  const { bend, blur } = SKILL[skill];
  const page = state.page.strokes.slice(0, state.before);
  const mood: Mood = (n) => mix(state.salt, state.turn, seat, n);
  const doodle =
    seat === outsider(state) ? likeliest(state, page, blur, (i) => mood(300 + i)) : (wordOf(word(state)).doodle ?? "");
  // Everybody draws the thing at the same place and size, so that the parts meet.
  const size = 0.8 + mix(state.salt, 1) * 0.14;
  const flip = mix(state.salt, 2) < 0.4 ? -1 : 1;
  const shape = (lines: readonly number[][], scale: number) =>
    lines.map((line) => {
      const [dx, dy] = [(mood(3) - 0.5) * bend, (mood(4) - 0.5) * bend];
      return line.map((v, i) => {
        const other = line[i ^ 1] as number;
        const off = (v - 0.5 + Math.sin(other * 6 + mood(5 + (i % 2)) * 6) * bend) * scale;
        const shake = (mood(20 + i) - 0.5) * 0.006;
        return clean(0.5 + off * (i % 2 === 0 ? flip : 1) + (i % 2 === 0 ? dx : dy) + shake);
      });
    });
  const parts = shape(readDoodle(doodle), size)
    .map((line) => ({ line, gap: missing(line, page) }))
    .sort((a, b) => b.gap - a.gap);
  const best = parts[0];
  if (best && best.gap > 0.02) return best.line;
  const extras = shape(EXTRAS, 1).map((line) => ({ line, gap: missing(line, page) * (0.5 + mood(line.length)) }));
  return extras.reduce((a, b) => (b.gap > a.gap ? b : a)).line;
}

/** Length of a line times how far it is from everything on the page. */
function missing(line: readonly number[], page: readonly (readonly number[])[]): number {
  let far = 0;
  let length = 0;
  for (let i = 0; i < line.length; i += 2) {
    const [x, y] = [line[i] as number, line[i + 1] as number];
    if (i > 0) length += Math.hypot(x - (line[i - 2] as number), y - (line[i - 1] as number));
    let near = 0.25;
    for (const other of page)
      for (let k = 0; k < other.length; k += 2)
        near = Math.min(near, Math.hypot(x - (other[k] as number), y - (other[k + 1] as number)));
    far += near < 0.05 ? 0 : near;
  }
  return (far / (line.length / 2)) * (0.15 + length);
}

/** The doodle of this category that the picture resembles most. */
function likeliest(
  state: Readonly<State>,
  strokes: Drawing["strokes"],
  blur: number,
  noise: (i: number) => number,
): string {
  const { category } = wordOf(word(state));
  const alike = resemblance({ strokes, ink: strokes.reduce((sum, s) => sum + s.length, 0) });
  let best = { doodle: "", score: Number.NEGATIVE_INFINITY };
  for (const [i, d] of DOODLES.entries()) {
    if (!CATEGORY_OF.has(d.id) || CATEGORY_OF.get(d.id) !== category) continue;
    const score = (alike[i] as number) + (noise(i) - 0.5) * blur;
    if (score > best.score) best = { doodle: d.doodle, score };
  }
  return best.doodle;
}

const CATEGORY_OF = new Map(WORDS.filter((w) => w.doodle).map((w) => [w.id, w.category]));

/** The bot types what it sees. It is never told the word. */
function guess(state: Readonly<State>, skill: Skill, rng: Rng): string {
  const { category } = wordOf(word(state));
  const doodle = likeliest(state, state.page.strokes, SKILL[skill].blur, () => rand(rng));
  const options = WORDS.filter((w) => w.category === category);
  const found = options.find((w) => w.doodle === doodle) ?? options[randInt(rng, options.length)];
  return found ? (inLang(found.names, state.lang)[0] as string) : "";
}

const clean = (v: number) => Math.min(1, Math.max(0, v));
