import { colorName, type Lang, type Layout } from "@gamerr/kit";
import {
  choicesFor,
  duelId,
  duelOpen,
  type Player,
  playerAt,
  pointId,
  type State,
  suspectsFor,
  times,
  voteId,
  votersOf,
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
      return wait(
        times(state) > 1 ? text.lastQuestion : text.question(state.round + 1),
        times(state) > 1 ? text.countsDouble : text.thinkOfALie,
      );
    case "write":
      if (me.sends >= RULES.sends) return wait(me.lie ? text.lieIsIn : text.enough, me.lie ?? text.weLieForYou);
      return {
        kind: "text",
        id: writeId(state, me),
        ...writeTitle(me, text),
        word: state.question,
        placeholder: me.lie ? text.betterLie : text.yourLie,
        maxLength: RULES.maxLength,
        drafts: true,
        ...(me.lie === null ? { button: text.lieForMe } : {}),
      };
    case "vote": {
      const choices = choicesFor(state, seat);
      return {
        kind: "choices",
        id: voteId(state),
        title: text.whichIsTrue,
        options: choices.map((i) => state.cards[i]?.text as string),
        ...(me.vote === null ? {} : { picked: choices.indexOf(me.vote) }),
        look: choices.length > 5 ? "grid" : "list",
      };
    }
    case "point": {
      const suspects = suspectsFor(state, seat);
      const mine = state.cards[state.big]?.authors.includes(seat);
      return {
        kind: "choices",
        id: pointId(state),
        title: mine ? text.blameSomeone : text.whoWrote,
        options: suspects.map((s) => ({ text: nameOf(state, s, lang), seat: s })),
        ...(me.point === null ? {} : { picked: suspects.indexOf(me.point) }),
        look: suspects.length > 5 ? "grid" : "list",
      };
    }
    case "lie":
    case "truth":
      if (me.gained > 0) return wait(text.points(me.gained), why(state, me, text));
      return wait(text.lookAtTv);
    case "scores":
      return wait(me.earned > 0 ? text.points(me.earned) : text.noPoints, story(state, me, lang));
    case "duel":
      if (!state.duel.tied.includes(seat)) return wait(text.tie, text.theyPlayOn);
      if (state.duel.out.includes(seat)) return wait(text.wrong, text.outOfDecider);
      if (!duelOpen(state)) return wait(text.readTheFact, text.firstTapRule);
      return {
        kind: "choices",
        id: duelId(state),
        title: text.whichIsTrueQuick,
        options: state.cards.map((c) => c.text),
      };
    case "duelEnd":
    case "over":
      if (state.duel.winner === seat) return wait(text.youGotIt);
      return wait(
        state.duel.winner === null ? text.nobodyGotIt : text.gotIt(playerAt(state, state.duel.winner)?.name ?? ""),
      );
  }
}

/** What became of the last lie. The question stays below it. */
function writeTitle(me: Readonly<Player>, text: Text): { title?: string } {
  if (me.refused) return { title: text.refused[me.refused] };
  return me.lie ? { title: text.gotABetterOne(me.lie) } : {};
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerAt(state, seat)?.name ?? "";
  const twice = state.players.filter((p) => p.name === name).length > 1;
  return twice ? `${name} (${colorName(seat, lang)})` : name;
}

/** For what the points of this moment are. */
function why(state: Readonly<State>, me: Readonly<Player>, text: Text): string {
  if (state.phase === "truth") return text.foundTruth;
  const card = state.order[state.turn] as number;
  if (!state.cards[card]?.authors.includes(me.seat)) return text.pointedRight;
  const believers = votersOf(state, card).length;
  return me.borrowed ? text.believedOurs(believers) : text.believedYou(believers);
}

function story(state: Readonly<State>, me: Readonly<Player>, lang: Lang): string {
  const text = texts.in(lang);
  const lines: string[] = [];
  const mine = state.cards.findIndex((c) => c.authors.includes(me.seat));
  const believers = mine < 0 ? 0 : votersOf(state, mine).length;
  if (believers > 0) lines.push(me.borrowed ? text.believedOurs(believers) : text.believedYou(believers));
  const choice = me.vote === null ? undefined : state.cards[me.vote];
  if (choice?.truth) lines.push(text.foundTruth);
  else if (choice)
    lines.push(
      choice.authors.length > 0 ? text.fooledBy(choice.authors.map((s) => nameOf(state, s, lang))) : text.fooledByUs,
    );
  return lines.join(" ") || text.nextTime;
}
