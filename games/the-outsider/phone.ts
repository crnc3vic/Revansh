import {
  type ByLang,
  type HandCard,
  inLang,
  type Lang,
  type Layout,
  packDrawing,
  seatLook,
  shapePath,
} from "@gamerr/kit";
import {
  drawer,
  guessId,
  lineId,
  nameOf,
  nextDrawer,
  others,
  outsider,
  type Player,
  playerAt,
  type State,
  suspectId,
  voteId,
  word,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { CATEGORIES, wordOf } from "./sim/words.ts";
import { texts } from "./text/index.ts";

/** One chalk for each seat, bright enough for a dark door. */
export const CHALK = ["#ff5a45", "#5b93ff", "#ffd04a", "#3fcf7f", "#ff9ad2", "#5fe0f2", "#b184ff", "#fbf6ea"] as const;
export const BOARD = "#1d2a2b";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export const categoryName = (state: Readonly<State>, lang: Lang): string =>
  inLang(CATEGORIES[wordOf(word(state)).category] as ByLang<string>, lang);
export const wordName = (state: Readonly<State>, lang: Lang): string =>
  inLang(wordOf(word(state)).names, lang)[0] as string;

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  const hidden = outsider(state) === seat;
  const category = categoryName(state, lang);
  // The one place where a word leaves the simulation before the reveal, and never for the outsider.
  const secret = hidden ? "?" : wordName(state, lang);
  switch (state.phase) {
    case "secret":
      return wait(secret, `${category}. ${hidden ? text.youAreOut : text.youKnow}`);
    case "draw":
      if (seat === drawer(state)) {
        if (state.resting) return wait(text.lineDone, text.look);
        return {
          kind: "draw",
          id: lineId(state),
          title: text.oneLine(category, secret),
          colors: CHALK,
          pen: seat,
          paper: BOARD,
          under: packDrawing(state.page),
          once: true,
        };
      }
      return suspects(state, me, `${text.known(category, secret)} ${text.whoIsIt}`, {
        ...(nextDrawer(state) === seat ? { note: text.youAreNext } : {}),
      });
    case "talk":
      return suspects(state, me, me.ready ? text.waitForVote : `${text.known(category, secret)} ${text.whoIsIt}`, {
        ...(me.ready ? {} : { button: text.readyToVote }),
      });
    case "vote": {
      const options = others(state, seat);
      return {
        kind: "choices",
        id: voteId(state),
        title: text.voteFor,
        options: options.map((p) => ({ text: p.name, seat: p.seat })),
        ...(me.vote === null ? {} : { picked: options.findIndex((p) => p.seat === me.vote) }),
      };
    }
    case "count":
      return wait(text.look, text.counting);
    case "guess":
      if (!hidden) return wait(text.caught(nameOf(state, outsider(state))), text.oneGuess);
      return {
        kind: "text",
        id: guessId(state),
        title: state.refused ? text.tooRude : text.yourGuess(category),
        placeholder: text.theWord,
        maxLength: RULES.maxLength,
        drafts: true,
      };
    case "reveal":
    case "over":
      return wait(text.points(me.gained), text.wordWas(wordName(state, lang)));
  }
}

/** The same screen for everybody, so that a look over the shoulder tells nothing but the word itself. */
function suspects(
  state: Readonly<State>,
  me: Player,
  title: string,
  { note, button }: { note?: string; button?: string },
): Layout {
  return {
    kind: "hand",
    id: suspectId(state),
    title: note ? `${note} ${title}` : title,
    cards: others(state, me.seat).map(
      (p): HandCard => ({
        key: `${p.seat}`,
        face: "",
        icon: shapePath(seatLook(p.seat).shape),
        text: p.name,
        on: me.suspect === p.seat,
        color: seatLook(p.seat).color,
      }),
    ),
    ...(button ? { button } : {}),
  };
}
