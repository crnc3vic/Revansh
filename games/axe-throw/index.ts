import { defineGame, type Lang, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import {
  create,
  find,
  inPlayoff,
  isFinale,
  type Player,
  result,
  type State,
  step,
  targetOf,
  throwId,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "axe-throw",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 5,
  kind: "aim",
  minutes: 4,
  color: "#8ccf6a",
  create,
  step,
  result,
  bot,
  controls,
  loadView: () => import("./view/index.ts"),
});

function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = find(state, seat);
  if (!me) return { kind: "wait", title: text.watching };
  if (state.phase === "table") {
    const more = state.round + 1 < state.order.length;
    return {
      kind: "wait",
      title: text.points(me.score),
      text: more ? text.nextTarget : text.thatWasAll,
    };
  }
  if (state.phase === "over") return { kind: "wait", title: text.points(me.score) };
  if (state.playoff) {
    if (!inPlayoff(state, me)) return { kind: "wait", title: text.playoff, text: text.playoffRule };
    if (me.distance !== null) return { kind: "wait", title: text.thrown, text: text.watchTv };
    if (!me.flight) return { kind: "flick", id: throwId(state, me), title: text.oneAxe, hint: text.closestWins };
  }
  if (me.flight) return { kind: "wait", title: text.flying };
  if (me.reload > 0) return { kind: "wait", ...verdict(state, me, text) };
  return { kind: "flick", id: throwId(state, me), title: text.flick, hint: hint(state, me, text) };
}

function verdict(state: Readonly<State>, { last, score }: Player, text: Text): { title: string; text: string } {
  if (!last) return { title: text.theBell, text: text.points(score) };
  if (last.advice) return { title: text.missed, text: text.advice[last.advice] };
  const points = last.points * (isFinale(state) ? RULES.lastTimes : 1);
  return { title: text.atTheBell(points), text: text.ifItStays };
}

function hint(state: Readonly<State>, me: Player, text: Text): string {
  if (me.last?.advice) return text.advice[me.last.advice];
  if (!me.last) return state.round === 0 && me.throws === 0 ? text.firstHint : text.targets[targetOf(state).id].tip;
  return text.fasterIsHigher;
}
