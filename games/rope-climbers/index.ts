import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, outcome, result, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "rope-climbers",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "coop",
  minutes: 5,
  color: "#f2a33a",
  create,
  step,
  result,
  outcome,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = state.goats.find((g) => g.seat === seat);
    if (state.phase === "won" || state.phase === "lost" || !me) {
      return { kind: "wait", title: state.phase === "lost" ? text.lost : text.won };
    }
    const guilty = state.blame === seat;
    const note =
      state.phase === "fallen"
        ? guilty
          ? text.blamed
          : text.fallen
        : me.dizzy > 0
          ? text.dizzy
          : me.hanging
            ? text.dangling
            : guilty
              ? text.blamed
              : text.tied;
    const dizzy = me.dizzy > 0;
    return { kind: "pad", stick: "x", a: text.jump, aOff: dizzy, b: text.hold, bOff: dizzy, note };
  },
  loadView: () => import("./view/index.ts"),
});
