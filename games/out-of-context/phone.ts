import { colorName, type Lang, type Layout } from "@gamerr/kit";
import {
  authorNow,
  DUEL_ID,
  duelOpen,
  fallback,
  guessId,
  type Player,
  playerAt,
  type State,
  writeId,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  switch (state.phase) {
    case "intro":
      return wait(text.secretComing, state.times > 1 ? text.lastRoundHint : undefined);
    case "write":
      return write(state, me, text);
    case "guess": {
      const author = authorNow(state);
      if (author === me) return wait(text.straightFace, text.giveNothingAway);
      return {
        kind: "choices",
        id: guessId(state),
        title: text.tapQuestion(nameOf(state, author.seat, lang)),
        word: text.quote(author.answer ?? ""),
        options: author.questions,
        ...(me.guess === null ? {} : { picked: me.guess }),
      };
    }
    case "reveal":
      return reveal(state, me, text);
    case "duel":
      return duel(state, me, text);
    case "duelEnd":
    case "over": {
      const { card, winner } = state.duel;
      if (!card) return wait(text.thatsAll);
      if (winner === seat) return wait(text.youGotIt);
      if (winner !== null) return wait(text.gotIt(nameOf(state, winner, lang)));
      return wait(text.nobodyGotIt, whyWins(state, text, lang));
    }
  }
}

/** Nobody was right in the decider. Says who wins all the same, and why. */
export function whyWins(state: Readonly<State>, text: Text, lang: Lang): string {
  const { seat, why } = fallback(state);
  const name = nameOf(state, seat, lang);
  return why === "fooled" ? text.fooledMore(name) : text.drawPicks(name);
}

function write(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  if (me.answer !== null) return wait(text.quote(me.answer), me.lent ? text.lentToYou : text.isIn);
  return {
    kind: "text",
    id: writeId(state, me),
    title: me.refused ? text.refused[me.refused] : text.onlyYou,
    word: me.questions[me.asked] as string,
    placeholder: text.oneAnswer,
    maxLength: RULES.maxLength,
    drafts: true,
    button: text.answerForMe,
    cards: me.questions.flatMap((face, i) =>
      i === me.asked ? [] : [{ key: String(i), face, text: text.decoy, color: "#f0e2c8" }],
    ),
  };
}

function reveal(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  if (!state.paid) return wait(text.lookAtTv);
  const points = me.gained > 0 ? text.points(me.gained) : text.noPoints;
  const author = authorNow(state);
  if (author !== me)
    return wait(points, me.gained > 0 ? text.youGuessed : text.itWas(author.questions[author.asked] as string));
  if (state.verdict === "tooEasy") return wait(points, text.youTooEasy);
  if (state.verdict === "tooFar") return wait(points, text.youTooFar);
  return wait(points, text.youFooled(state.players.length - 1 - rightOnes(state, me)));
}

const rightOnes = (state: Readonly<State>, author: Readonly<Player>) =>
  state.players.filter((p) => p !== author && p.guess === author.asked).length;

function duel(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  const { tied, out, card } = state.duel;
  if (!card || !tied.includes(me.seat)) return wait(text.tie, text.theyPlayOn);
  if (out.includes(me.seat)) return wait(text.wrong, text.outOfDecider);
  if (!duelOpen(state)) return wait(text.readAnswer, text.firstTapRule);
  return {
    kind: "choices",
    id: DUEL_ID,
    title: text.whichQuick,
    word: text.quote(card.answer),
    options: card.questions,
  };
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
