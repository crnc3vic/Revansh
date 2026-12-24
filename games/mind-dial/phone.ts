import { colorName, type Lang, type Layout, otherSide, type Side } from "@gamerr/kit";
import {
  betId,
  clueId,
  dialId,
  giverOf,
  guessersOf,
  hunchId,
  hunchOf,
  maySense,
  playerAt,
  type State,
  sideOf,
} from "./sim/index.ts";
import { RULES, TEAMS } from "./sim/rules.ts";
import { type Text, texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const side = sideOf(state, seat);
  if (side === undefined) return wait(text.lookAtTv);
  const giver = giverOf(state);
  const mine = side === state.side;
  const [low, high] = state.pair.ends as [string, string];
  switch (state.phase) {
    case "intro":
      return wait(text.youAre(teamName(side, lang)), seat === giver ? text.youSend : undefined);
    case "clue":
      if (seat === giver)
        return {
          kind: "text",
          id: clueId(state),
          title: state.refused ? text.refused[state.refused.why] : text.whatFits,
          placeholder: text.anything,
          maxLength: RULES.maxClue,
          drafts: true,
          // The only place that knows the target before the reveal.
          scale: { low, high, at: state.target },
        };
      return sense(state, seat, text.blind(nameOf(state, giver, lang)));
    case "dial": {
      if (seat === giver) return wait(text.pokerFace, state.clue ?? "");
      if (maySense(state, seat)) return sense(state, seat, text.prepare, state.clue ?? "");
      const team = guessersOf(state).length;
      const locked = state.locks.includes(seat);
      return {
        kind: "slider",
        id: dialId(state),
        title: text.whereIs,
        word: state.clue ?? "",
        value: state.needle,
        low,
        high,
        bare: true,
        button: `${locked ? text.locked : text.lock} ${state.locks.length}/${team}`,
      };
    }
    case "bet": {
      if (mine) return wait(text.theyBet(teamName(otherSide(side), lang)));
      const bet = state.bets.find((b) => b.seat === seat);
      return {
        kind: "choices",
        id: betId(state),
        title: text.betSide,
        options: [
          { text: text.left, detail: low },
          { text: text.right, detail: high },
        ],
        look: "grid",
        ...(bet ? { picked: bet.value } : {}),
      };
    }
    case "reveal":
      return wait(state.shot ? (mine ? text.points(state.shot.points) : outcomeOfBet(state, text)) : text.noClue);
    case "over":
      return wait(state.winner === side ? text.weWin : text.theyWin);
  }
}

function outcomeOfBet(state: Readonly<State>, text: Text): string {
  if (!state.shot?.bet) return text.noBet;
  return state.shot.won ? text.goodBet : text.badBet;
}

/** A mark of one's own, that nobody else sees. */
function sense(state: Readonly<State>, seat: number, title: string, word?: string): Layout {
  const [low, high] = state.pair.ends as [string, string];
  return {
    kind: "slider",
    id: hunchId(state),
    title,
    ...(word ? { word } : {}),
    value: hunchOf(state, seat),
    low,
    high,
    bare: true,
  };
}

export const teamName = (side: Side, lang: Lang): string => texts.in(lang).teams[TEAMS[side].id as keyof Text["teams"]];

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
