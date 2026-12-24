import {
  type Drawing,
  type Input,
  input,
  type Lang,
  mix,
  NO_INPUT,
  type Rng,
  rand,
  randInt,
  type Skill,
  sameText,
} from "@gamerr/kit";
import { answersIn, DOODLES, type Doodle, resemblance, wordIn } from "@gamerr/kit/doodles";
import { drawByHand } from "@gamerr/kit/hand";
import {
  choicesFor,
  entryAt,
  letterOf,
  playerAt,
  type State,
  seenOf,
  showId,
  stepId,
  textBefore,
  voteId,
  voteNow,
} from "./sim/index.ts";
import { PENS, RULES } from "./sim/rules.ts";

/** How far shapes are bent, points drawn in a second, and how blurred the bot sees a drawing. */
const SKILL: Record<Skill, { bend: number; pace: number; blur: number }> = {
  easy: { bend: 0.075, pace: 12, blur: 0.36 },
  normal: { bend: 0.045, pace: 16, blur: 0.2 },
  hard: { bend: 0.02, pace: 20, blur: 0.08 },
};

/** Somebody who shrugs, with a question mark on each side. For everything that a bot cannot draw. */
const SHRUG =
  "O 50,30,13;P 45,28;P 55,28;S 45,37 50,34 55,37;L 50,43 50,68;L 50,68 38,92;L 50,68 62,92;L 50,50 32,58 24,44;L 50,50 68,58 76,44;S 8,22 14,12 22,20 15,30 15,38;P 15,46;S 78,22 84,12 92,20 85,30 85,38;P 85,46";

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return NO_INPUT;
  const mood = (n: number) => mix(state.salt, state.step, state.showing, seat, n);
  switch (state.phase) {
    case "draw":
      return me.done ? NO_INPUT : draw(state, seat, skill, mood);
    case "guess":
      if (me.done || state.age < 4 + mood(1) * 8) return NO_INPUT;
      return input({ actions: [{ type: "text", id: stepId(state), value: look(state, seat, skill, rng) }] });
    case "show": {
      // A heart for some of what appears, a moment later.
      const entries = state.letters[state.showing]?.entries ?? [];
      const i = seenOf(state) - 1;
      const entry = entries[i];
      if (!entry || entry.seat === seat || entry.hearts.includes(seat) || mood(20 + i) > 0.35) return NO_INPUT;
      return rand(rng) < 0.02 ? input({ actions: [{ type: "card", id: showId(state), card: `${i}` }] }) : NO_INPUT;
    }
    case "voteDrawing":
    case "voteMistake": {
      const vote = voteNow(state) as 0 | 1;
      const choices = choicesFor(state, vote, seat);
      if (me.votes[vote] !== null || choices.length === 0 || state.age < 4 + mood(2) * 6) return NO_INPUT;
      // It votes for what it liked during the show.
      const liked = choices.findIndex((i) => {
        const ballot = state.ballots[vote][i];
        return ballot && entryAt(state, ballot).hearts.includes(seat);
      });
      const value = liked >= 0 ? liked : randInt(rng, choices.length);
      return input({ actions: [{ type: "choice", id: voteId(state), value }] });
    }
    default:
      return NO_INPUT;
  }
}

/** Doodles by the words that asked for them. */
const known = new Map<string, string>();

/** The doodle for these words, or for one thing that they name. */
function doodleFor(words: string, lang: Lang): string {
  const key = `${lang} ${words}`;
  let doodle = known.get(key);
  if (doodle === undefined) {
    const called = (d: Doodle, text: string) => answersIn(d, lang).some((name) => sameText(name, text, lang));
    const parts = words.split(/\s+/);
    const found = DOODLES.find((d) => called(d, words)) ?? DOODLES.find((d) => parts.some((part) => called(d, part)));
    doodle = found?.doodle ?? SHRUG;
    known.set(key, doodle);
  }
  return doodle;
}

function draw(state: Readonly<State>, seat: number, skill: Skill, mood: (n: number) => number): Input {
  const letter = letterOf(state, seat);
  const page = letter.entries[state.step]?.page as Drawing;
  const { bend, pace } = SKILL[skill];
  const doodle = doodleFor(textBefore(letter, state.step), state.lang);
  const next = drawByHand(page, doodle, (state.age - 1.5 - mood(3) * 2) * pace, { bend, mood });
  if (next === "later") return NO_INPUT;
  if (next === "done") return input({ actions: [{ type: "card", id: stepId(state), card: "" }] });
  // Mostly ink, and one colour that this bot likes.
  const color = next.line > 0 && mood(30 + next.line) < 0.35 ? 1 + Math.floor(mood(4) * (PENS.length - 1)) : 0;
  return input({ actions: [{ type: "stroke", id: stepId(state), points: next.points, color }] });
}

/** Names what the drawing resembles most. The bot never sees what it was meant to be. */
function look(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): string {
  const page = letterOf(state, seat).entries[state.step - 1]?.page as Drawing;
  const { blur } = SKILL[skill];
  const alike = resemblance(page).map((v) => v + (rand(rng) - 0.5) * blur);
  const best = alike.indexOf(Math.max(...alike));
  return wordIn(DOODLES[best] as Doodle, state.lang).slice(0, RULES.maxLength);
}
