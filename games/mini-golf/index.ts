import { defineGame, type Lang, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, find, holeOf, isLast, isPlaying, puttId, result, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "mini-golf",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 5,
  kind: "aim",
  minutes: 4,
  color: "#9d7bb0",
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
  if (state.phase === "table")
    return {
      kind: "wait",
      title: text.points(me.score),
      text: isLast(state) ? text.thatWasAll : text.nextHole,
    };
  if (state.phase === "over" && !state.playoff) return { kind: "wait", title: text.points(me.score) };
  if (!isPlaying(state, me)) return { kind: "wait", title: text.playoff, text: text.playoffRule };
  if (state.playoff && state.champion >= 0)
    return { kind: "wait", title: state.champion === seat ? text.youWin : text.soClose };
  if (me.place > 0) {
    return { kind: "wait", title: text.places[me.place - 1] ?? text.in, text: text.gained(me.gained) };
  }
  if (state.phase === "beat") return { kind: "wait", title: text.holeOver, text: text.stayedOut };
  if (state.phase === "settle") return { kind: "wait", title: text.timeUp, text: text.mayDrop };
  // The same `id` while the ball rolls. A new one would drop a finger that is already on the glass.
  return {
    kind: "flick",
    id: puttId(state, me),
    title: text.flick,
    hint: me.putts === 0 ? text.holes[holeOf(state).id].tip : text.upIsArrow,
  };
}
