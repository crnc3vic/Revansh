import { colorName, type Lang, type Layout } from "@gamerr/kit";
import {
  betId,
  clueId,
  cluesBy,
  cluesEach,
  guesserOf,
  guessId,
  heardClues,
  isDone,
  playerAt,
  type State,
  writersOf,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { type Text, texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const guesser = guesserOf(state) === seat;
  const word = state.word.word;
  switch (state.phase) {
    case "intro":
      return guesser ? wait(text.youGuess, text.guessHint) : wait(text.youWrite, text.writeHint);
    case "clue":
      return guesser ? betOnClues(state, seat, text) : write(state, seat, word, text, lang);
    case "meet": {
      if (guesser) return wait(text.lookAtTv);
      const mine = cluesBy(state, seat);
      if (mine.length === 0) return wait(word, text.noClue);
      const lost = mine.filter((c) => c.gone).map((c) => c.text);
      return lost.length > 0 ? wait(text.twin(lost.join(", ")), text.twinHint) : wait(text.through);
    }
    case "guess":
      return guesser ? guess(state, text) : betOnGuess(state, seat, word, text);
    case "reveal":
      return wait(state.ending ? text.endings[state.ending] : "", word);
    case "over":
      return wait(text.score(state.score, state.total));
  }
}

/** Nobody in the dark is idle: the guesser bets on how many clues will be left. */
function betOnClues(state: Readonly<State>, seat: number, text: Text): Layout {
  const most = writersOf(state).length * cluesEach(state);
  const mine = state.bets.find((b) => b.seat === seat);
  return {
    kind: "choices",
    id: betId(state),
    title: text.betClues,
    options: Array.from({ length: most + 1 }, (_, i) => String(i)),
    look: "grid",
    ...(mine ? { picked: mine.value } : {}),
  };
}

function write(state: Readonly<State>, seat: number, word: string, text: Text, lang: Lang): Layout {
  const mine = cluesBy(state, seat);
  if (!writersOf(state).includes(seat)) return wait(word, text.full);
  if (isDone(state, seat)) {
    const missing = writersOf(state).filter((s) => !isDone(state, s) && playerAt(state, s));
    return wait(
      mine.map((c) => c.text).join(", "),
      missing.length > 0 ? text.waitFor(missing.map((s) => nameOf(state, s, lang)).join(", ")) : undefined,
    );
  }
  const no = state.refused.find((r) => r.seat === seat)?.why;
  const ask = cluesEach(state) > 1 ? text.clueOf(mine.length + 1) : text.oneClue;
  return {
    kind: "text",
    id: clueId(state, seat),
    title: no ? text.refused[no] : ask,
    placeholder: text.oneWord,
    maxLength: RULES.maxClue,
    drafts: true,
    cards: [{ key: "word", face: word, color: "#56e0c8" }],
  };
}

function guess(state: Readonly<State>, text: Text): Layout {
  return {
    kind: "text",
    id: guessId(state),
    title: text.whatIsIt,
    placeholder: text.answer,
    maxLength: RULES.maxGuess,
    drafts: true,
    button: text.pass,
    cards: heardClues(state).map((c, i) => ({ key: String(i), face: c.text, color: "#ffe9b8" })),
  };
}

function betOnGuess(state: Readonly<State>, seat: number, word: string, text: Text): Layout {
  const mine = state.bets.find((b) => b.seat === seat);
  return {
    kind: "choices",
    id: betId(state),
    title: text.betGuess,
    word,
    options: [text.yes, text.no],
    ...(mine ? { picked: mine.value } : {}),
  };
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
