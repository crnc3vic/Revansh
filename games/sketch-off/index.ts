import { defineGame, type Lang, type Layout } from "@gamerr/kit";
import { wordIn } from "@gamerr/kit/doodles";
import { bot } from "./bots.ts";
import {
  create,
  drawId,
  guessId,
  type Player,
  result,
  type State,
  secret,
  shown,
  sideOf,
  step,
  voteId,
} from "./sim/index.ts";
import { OPTIONS, RULES } from "./sim/rules.ts";
import { hasVoted, judgeId, others, paintId, type Show, showWords } from "./sim/show.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "sketch-off",
  texts,
  players: { min: 3, max: 8 },
  fillTo: 6,
  kind: "talk",
  minutes: 6,
  color: "#e58cf0",
  options: OPTIONS,
  create,
  step,
  result,
  bot,
  shown,
  controls,
  loadView: () => import("./view/index.ts"),
});

function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = state.players.find((p) => p.seat === seat);
  if (!me) return { kind: "wait", title: text.watching };
  const side = sideOf(state, seat);
  const show = state.show as Show;
  switch (state.phase) {
    case "ready":
      return side === null
        ? { kind: "wait", title: text.eyesUp, text: text.typeWhatYouSee }
        : { kind: "wait", title: text.drawNext, text: text.yourPage[side] };
    case "draw":
      // The `id` must stay the same while the round runs. A new one would wipe the drawing or a half-typed guess.
      if (side !== null)
        return {
          kind: "draw",
          id: drawId(state),
          title: text.drawThis[side],
          word: wordIn(secret(state), lang),
        };
      if (me.solvedAt === null)
        return {
          kind: "text",
          id: guessId(state),
          title: text.whatIsIt,
          placeholder: text.yourGuess,
          maxLength: RULES.maxGuessLength,
        };
      return solved(state, me, text);
    case "votes":
      if (side !== null) return { kind: "wait", title: text.pensDown };
      if (me.solvedAt === null) return { kind: "wait", title: text.timeIsUp };
      return solved(state, me, text);
    case "call":
      return { kind: "wait", title: text.everybodyDraws, text: text.twoThings };
    case "paint":
      return { kind: "draw", id: paintId(show), title: text.drawBoth, word: both(show, lang) };
    case "judge":
      if (hasVoted(show, seat)) return { kind: "wait", title: text.voted, text: text.keepQuiet };
      return {
        kind: "choices",
        id: judgeId(show),
        title: text.bestPicture,
        options: others(show, seat).map((sheet) => text.picture(show.sheets.indexOf(sheet) + 1)),
        look: "grid",
      };
    case "prizes":
      return {
        kind: "wait",
        title: me.gained > 0 ? text.gained(me.gained) : text.misunderstood,
        text: text.nextRound,
      };
    default: {
      const itWas = text.itWas(wordIn(secret(state), lang));
      return {
        kind: "wait",
        title: me.gained > 0 ? text.gained(me.gained) : itWas,
        text: me.gained > 0 ? itWas : state.round + 1 < state.rounds ? text.nextIsYours : text.whatAnEvening,
      };
    }
  }
}

/** The two things of a show, in the language of the reader. */
export const both = (show: Readonly<Show>, lang: Lang) =>
  showWords(show)
    .map((w) => wordIn(w, lang))
    .join(" + ");

function solved(state: Readonly<State>, me: Player, text: Text): Layout {
  if (me.vote === null)
    return {
      kind: "choices",
      id: voteId(state),
      title: text.whichPage,
      options: [text.pages[0], text.pages[1]],
      look: "grid",
    };
  return { kind: "wait", title: text.gotIt, text: text.straightFace };
}
