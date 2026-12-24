import { defineGame, type Lang, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import {
  canPick,
  create,
  find,
  inRolloff,
  isLast,
  type Player,
  pickId,
  result,
  rivals,
  type State,
  step,
  throwId,
} from "./sim/index.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "bowling",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "aim",
  minutes: 3,
  color: "#e8743b",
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
  if (state.phase === "over") return { kind: "wait", title: text.points(me.score) };
  if (state.phase === "rolloff" && !inRolloff(state, me))
    return { kind: "wait", title: text.rolloff, text: text.rolloffRule };
  if (me.stage === "aim") return { kind: "flick", id: throwId(state, me), ...prompt(state, me, text) };
  if (me.stage === "roll") return { kind: "wait", title: text.rolling };
  if (me.stage === "sweep") return { kind: "wait", title: text.left(me.pins.length), text: advice(me, text) };
  if (canPick(state, me))
    return {
      kind: "choices",
      id: pickId(state),
      title: text.whoseLane,
      options: rivals(state, seat).map((p) => ({ text: p.name, seat: p.seat })),
    };
  return { kind: "wait", ...summary(state, me, text) };
}

const advice = (me: Player, text: Text) => (me.advice ? text.advice[me.advice] : "");

function prompt(state: Readonly<State>, me: Player, text: Text): { title: string; hint: string } {
  if (state.phase === "rolloff") return { title: text.oneBall, hint: text.closestWins };
  const bend = me.bend === 0 ? null : me.bend > 0 ? "right" : "left";
  if (me.ball === 1) {
    const tip = advice(me, text);
    return { title: text.left(me.pins.length), hint: bend ? `${tip} ${text.laneBends[bend]}` : tip };
  }
  if (bend) return { title: text.yourLaneBends[bend], hint: text.sameCurve };
  if (state.frame === 0) return { title: text.flick, hint: text.firstHint };
  return { title: text.flick, hint: isLast(state) ? text.lastFrame : text.allPins };
}

function summary(state: Readonly<State>, me: Player, text: Text): { title: string; text: string } {
  const last = me.frames.at(-1);
  if (state.phase === "rolloff" || !last) return { title: text.rolled, text: text.watchTv };
  const bent = me.pick === -1 ? undefined : find(state, me.pick);
  return {
    title: text.frameResult[last.call](last.points),
    text: bent ? text.willBend(bent.name) : text.points(me.score),
  };
}
