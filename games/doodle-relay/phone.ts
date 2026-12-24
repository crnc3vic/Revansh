import { type Drawing, type HandCard, type Lang, type Layout, packDrawing, seatLook } from "@gamerr/kit";
import {
  type Ballot,
  choicesFor,
  entryAt,
  letterOf,
  NOTHING,
  nameOf,
  playerAt,
  type State,
  seenOf,
  showId,
  stepId,
  textBefore,
  voteId,
  voteNow,
  winnerOf,
} from "./sim/index.ts";
import { PENS, RULES } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

/** Letters for the entries of a vote, the same on the TV. */
export const LABELS = "ABCDEF";

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  switch (state.phase) {
    case "draw": {
      if (me.done) return waiting(state, text);
      const asked = textBefore(letterOf(state, seat), state.step);
      return {
        kind: "draw",
        id: stepId(state),
        title: asked === NOTHING ? text.drawNothing : text.draw,
        word: asked === NOTHING ? "?" : asked,
        colors: PENS,
        button: text.done,
      };
    }
    case "guess": {
      if (me.done) return waiting(state, text);
      const page = letterOf(state, seat).entries[state.step - 1]?.page as Drawing;
      return {
        kind: "text",
        id: stepId(state),
        title: me.refused ? text.tooRude : page.strokes.length > 0 ? text.whatIsIt : text.emptyPage,
        placeholder: text.yourGuess,
        maxLength: RULES.maxLength,
        drafts: true,
        picture: { ink: packDrawing(page), colors: PENS },
      };
    }
    case "post":
      return wait(text.posting);
    case "show":
      return hearts(state, seat, text);
    case "voteDrawing":
    case "voteMistake": {
      const vote = voteNow(state) as 0 | 1;
      const choices = choicesFor(state, vote, seat);
      if (choices.length === 0) return wait(text.look, text.onlyYours);
      const mine = me.votes[vote];
      return {
        kind: "choices",
        id: voteId(state),
        title: vote === 0 ? text.voteDrawing : text.voteMistake,
        options: choices.map((i) => {
          const ballot = state.ballots[vote][i] as Ballot;
          const { seat } = entryAt(state, ballot);
          return { text: titleOf(state, ballot, text), detail: `${LABELS[i]}, ${nameOf(state, seat)}`, seat };
        }),
        ...(mine === null ? {} : { picked: choices.indexOf(mine) }),
      };
    }
    case "results":
    case "over": {
      const won = ([0, 1] as const).map((v) => {
        const i = winnerOf(state, v);
        return i !== null && entryAt(state, state.ballots[v][i] as Ballot).seat === seat;
      });
      if (won[0]) return wait(text.bestDrawing, text.votes(me.drawingVotes));
      if (won[1]) return wait(text.bestMistake, text.votes(me.mistakeVotes));
      return wait(text.look, text.votes(me.drawingVotes + me.mistakeVotes));
    }
  }
}

/** What a drawing was meant to be, or what somebody guessed. */
export function titleOf(state: Readonly<State>, { letter, entry }: Ballot, text: Text): string {
  const from = state.letters[letter];
  if (!from) return "";
  return from.entries[entry]?.page ? textBefore(from, entry) : text.quote(from.entries[entry]?.text ?? NOTHING);
}

function waiting(state: Readonly<State>, text: Text): Layout {
  const missing = state.players.filter((p) => !p.done).map((p) => p.name);
  return wait(text.sent, missing.length <= 2 ? text.waitingFor(missing.join(", ")) : text.soon);
}

/** Everything of this letter that the TV has shown can be liked. */
function hearts(state: Readonly<State>, seat: number, text: Text): Layout {
  const entries = state.letters[state.showing]?.entries.slice(0, seenOf(state)) ?? [];
  const cards = entries.flatMap((e, i): HandCard[] =>
    e.seat === seat
      ? []
      : [
          {
            key: `${i}`,
            face: e.hearts.includes(seat) ? "♥" : "♡",
            text: e.page ? text.drew(nameOf(state, e.seat)) : text.quote(e.text),
            color: seatLook(e.seat).color,
          },
        ],
  );
  if (cards.length === 0) return wait(text.look, text.heartsSoon);
  return { kind: "hand", id: showId(state), title: text.giveHearts, cards };
}
