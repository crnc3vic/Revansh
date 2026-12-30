import { defineGame, input, rand } from "@gamerr/kit";
import { create, type Player, result, type State, step } from "./sim.ts";
import { texts } from "./text/index.ts";

const SKILL = { easy: 0.35, normal: 0.45, hard: 0.65 };

export default defineGame<State>({
  id: "template",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 1,
  color: "#ffc42e",
  create,
  step,
  result,
  controls: (state, seat, lang) => {
    const text = texts.in(lang);
    const me = state.players.find((p) => p.seat === seat);
    return { kind: "pad", stick: "xy", a: text.dash, note: text.coins(me?.score ?? 0) };
  },
  bot(state, seat, skill, rng) {
    const me = state.players.find((p) => p.seat === seat) as Player;
    const far = (c: { x: number; y: number }) => Math.hypot(c.x - me.x, c.y - me.y);
    const goal = state.coins.reduce((a, b) => (far(b) < far(a) ? b : a));
    const d = Math.max(0.01, far(goal));
    const pace = SKILL[skill];
    return input({
      x: ((goal.x - me.x) / d) * pace,
      y: ((goal.y - me.y) / d) * pace,
      pressedA: d > 4 && rand(rng) < 0.02 * pace,
    });
  },
  loadView: () => import("./view.ts"),
});
