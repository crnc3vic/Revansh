import { colorName, type Lang, type Layout, otherSide, type Side } from "@gamerr/kit";
import {
  cardId,
  foulId,
  isFinished,
  mayWhistle,
  membersOf,
  type Paper,
  playerAt,
  type State,
  sideOf,
  stageId,
  starOf,
  writeId,
  writtenBy,
} from "./sim/index.ts";
import { RULES, TEAMS } from "./sim/rules.ts";
import { type Text, texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const side = sideOf(state, seat);
  if (side === undefined) return wait(text.lookAtTv);
  const star = starOf(state);
  const rule = text.rules[state.act as 0 | 1 | 2];
  switch (state.phase) {
    case "intro":
      return wait(text.youAre(teamName(side, lang)));
    case "write":
      return write(state, seat, text);
    case "act":
      return wait(text.act(state.act + 1), rule);
    case "ready":
      if (seat === star)
        return { kind: "hand", id: stageId(state), title: `${text.yourTurn} ${rule}`, cards: [], button: text.start };
      return wait(text.next(nameOf(state, star, lang)), side === state.side ? text.youShout : text.youWatch);
    case "play":
      if (seat === star) return card(state, text);
      if (side === state.side) return wait(text.shout, rule);
      return foul(state, seat, rule, text);
    case "bow":
      return side === state.side ? wait(text.inTurn(state.won.length)) : foul(state, seat, rule, text);
    case "curtain":
    case "over":
      return wait(state.winner === side ? text.weWin : text.theyWin);
  }
}

function write(state: Readonly<State>, seat: number, text: Text): Layout {
  if (!playerAt(state, seat)) return wait(text.lookAtTv);
  if (isFinished(state, seat)) return wait(text.thanks);
  const refused = state.refused.some((r) => r.seat === seat);
  return {
    kind: "text",
    id: writeId(state, seat),
    title: refused ? text.another : text.writeCard(writtenBy(state, seat) + 1, state.own),
    placeholder: text.examples,
    maxLength: RULES.maxCard,
    drafts: true,
    button: text.noIdea,
  };
}

/** The only place that knows the card. */
function card(state: Readonly<State>, text: Text): Layout {
  return {
    kind: "choices",
    id: cardId(state),
    word: state.card === null ? "…" : (state.papers[state.card] as Paper).text,
    options: state.pool.length > 0 ? [text.got, text.skip] : [text.got],
  };
}

function foul(state: Readonly<State>, seat: number, rule: string, text: Text): Layout {
  const last = state.won.at(-1);
  if (!mayWhistle(state, seat) || last === undefined) return wait(text.watchThem, rule);
  const votes = `${state.whistles.length}/${membersOf(state, otherSide(state.side)).length}`;
  return {
    kind: "hand",
    id: foulId(state),
    title: `${rule} ${text.lastCard}`,
    word: (state.papers[last] as Paper).text,
    cards: [],
    button: `${state.whistles.includes(seat) ? text.whistled : text.foul} ${votes}`,
  };
}

export const teamName = (side: Side, lang: Lang): string => texts.in(lang).teams[TEAMS[side].id as keyof Text["teams"]];

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}
