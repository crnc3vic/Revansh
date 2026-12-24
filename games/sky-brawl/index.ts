import { defineGame } from "@gamerr/kit";
import { HABITS, play } from "./bots.ts";
import { create, lightness, type Player, result, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

const playerOf = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

export default defineGame<State>({
  id: "sky-brawl",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 4,
  color: "#ff8a5c",
  create,
  step,
  result,
  bot: (state, seat, skill, rng) => play(state, playerOf(state, seat) as Player, HABITS[skill], rng),
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = playerOf(state, seat);
    if (!me) return { kind: "wait", title: text.watching };
    if (!me.plays) return { kind: "wait", title: text.stormCall, text: text.stormWait };
    const weight = lightness(me);
    const note = weight < 0.34 ? text.points : weight < 0.7 ? text.pointsLight : text.pointsFeather;
    const out = me.out !== null;
    return { kind: "pad", stick: "xy", a: text.jump, aOff: out, b: text.swat, bOff: out, note: note(me.points) };
  },
  loadView: () => import("./view/index.ts"),
});
