import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, result, rounds, type State, step } from "./sim/index.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "bumper-arena",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 5,
  kind: "action",
  minutes: 4,
  color: "#2fa79b",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = state.players.find((p) => p.seat === seat);
    if (!me) return { kind: "wait", title: text.watching };
    if (state.phase === "table") {
      return {
        kind: "wait",
        title: text.points(me.score),
        text: state.round + 2 === rounds(state) ? text.lastRoundNext : text.nextFloor,
      };
    }
    const swims = me.mode === "wet" || me.mode === "fall";
    return { kind: "pad", stick: "xy", a: text.shove, aOff: swims, note: note(state, me, text) };
  },
  loadView: () => import("./view/index.ts"),
});

function note(state: Readonly<State>, me: State["players"][number], text: Text): string {
  const swims = me.mode === "wet" || me.mode === "fall";
  if (state.phase === "last" || state.phase === "won") {
    if (state.lastDry === me.seat) return text.lastDry;
    return swims ? text.out : text.stayDry;
  }
  if (state.phase === "gather") return state.decider && swims ? text.watchDecider : text.lastStand;
  if (swims) return me.mode === "wet" ? text.swim(Math.max(1, Math.ceil(me.timer))) : text.splash;
  return text.points(me.score);
}
