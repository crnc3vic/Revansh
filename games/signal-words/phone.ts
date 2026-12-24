import { colorName, type HandCard, type Lang, type Layout, otherSide, type Side } from "@gamerr/kit";
import {
  BOILER,
  clueId,
  clueNow,
  giverOf,
  guessersOf,
  guessId,
  mayPush,
  mayStop,
  NOBODY,
  numberId,
  numbersFor,
  PLAN_ID,
  playerAt,
  STOP,
  type State,
  sideOf,
  voteOf,
} from "./sim/index.ts";
import { TEAMS } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

/** What a word is worth, in colours. Only clue givers get it. */
export const MARK_COLORS = [TEAMS[0].color, TEAMS[1].color, "#cfc6b4", "#ff6a5a"] as const;

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const side = sideOf(state, seat);
  if (side === undefined) return wait(text.lookAtTv);
  const giver = playerAt(state, seat)?.giver === true;
  const mine = side === state.side;
  switch (state.phase) {
    case "intro":
      return giver
        ? wait(text.youSignal, text.signalHint(teamName(side, lang)))
        : wait(text.youGuess, text.guessHint(nameOf(state, giverOf(state, side).seat, lang)));
    case "clue":
      if (mine && giver) return clue(state, side, text);
      return plan(state, seat, side, giver, text.thinking(nameOf(state, giverOf(state, state.side).seat, lang)), text);
    case "guess":
      if (mine && !giver) return guess(state, seat, text);
      return plan(
        state,
        seat,
        side,
        giver,
        !mine ? (giver ? text.yoursNext : text.theyGuess(teamName(state.side, lang))) : text.youWatch,
        text,
      );
    case "open":
    case "turn":
      return wait(text.lookAtTv);
    case "over":
      return wait(state.winner === side ? text.weWin : text.theyWin);
  }
}

/** The closed words with what they are worth. The team's own come first, because a keyboard hides the rest. */
function key(state: Readonly<State>, side: Side, text: Text): HandCard[] {
  const names = (mark: number) =>
    mark === BOILER ? text.boiler : mark === NOBODY ? text.nobody : mark === side ? text.ours : text.theirs;
  return state.tiles
    .filter((t) => !t.open)
    .map((t) => ({ key: t.id, face: t.word, text: names(t.mark), color: MARK_COLORS[t.mark] as string }));
}

function clue(state: Readonly<State>, side: Side, text: Text): Layout {
  if (state.word) {
    const count = numbersFor(state);
    return {
      kind: "choices",
      id: numberId(state),
      title: text.howMany,
      word: state.word,
      options: [...Array.from({ length: count }, (_, i) => String(i + 1)), text.otherWord],
      look: "grid",
    };
  }
  const order = [side, BOILER, otherSide(side), NOBODY];
  const why = state.refused;
  const no = !why ? "" : why.why === "close" ? text.refused.close(why.word.toUpperCase()) : text.refused[why.why];
  return {
    kind: "text",
    id: clueId(state),
    title: [no, text.clueTitle].filter(Boolean).join(" "),
    placeholder: text.cluePlaceholder,
    maxLength: 20,
    cards: order.flatMap((mark) => {
      const color = MARK_COLORS[mark];
      return key(state, side, text).filter((c) => c.color === color);
    }),
  };
}

function guess(state: Readonly<State>, seat: number, text: Text): Layout {
  const now = clueNow(state);
  const mine = voteOf(state, seat);
  const count = (tile: number) => state.votes.filter((v) => v.tile === tile).length;
  const team = guessersOf(state, state.side).length;
  const stops = count(STOP);
  return {
    kind: "hand",
    id: guessId(state),
    ...(now ? { title: text.tapWords(now.number), word: now.word } : {}),
    look: "words",
    cards: state.tiles.flatMap((t, i) => {
      if (t.open) return [];
      const votes = count(i);
      const pinned = state.pins.some((v) => v.seat === seat && v.tile === i);
      return [
        {
          key: t.id,
          face: t.word,
          on: mine === i,
          ...(votes > 0 ? { text: `${votes}/${team}` } : pinned ? { text: "★" } : {}),
        },
      ];
    }),
    ...(mayStop(state) ? { button: `${text.stopHere}${stops > 0 ? ` ${stops}/${team}` : ""}` } : {}),
  };
}

/** For everybody who waits. They mark words for themselves, and clue givers study the key. */
function plan(state: Readonly<State>, seat: number, side: Side, giver: boolean, title: string, text: Text): Layout {
  const pinned = (id: string) => state.pins.some((v) => v.seat === seat && state.tiles[v.tile]?.id === id);
  const cards = giver
    ? key(state, side, text)
    : state.tiles.filter((t) => !t.open).map((t): HandCard => ({ key: t.id, face: t.word }));
  return {
    kind: "hand",
    id: PLAN_ID,
    title,
    look: "words",
    cards: cards.map((c) => (pinned(c.key) ? { ...c, on: true, text: `★ ${c.text ?? ""}`.trim() } : c)),
    ...(state.phase === "clue" ? { button: mayPush(state, seat) ? text.hurry : text.whistled } : {}),
  };
}

export const teamName = (side: Side, lang: Lang): string => texts.in(lang).teams[TEAMS[side].id as keyof Text["teams"]];

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
