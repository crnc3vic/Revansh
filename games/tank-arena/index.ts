import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, result, rounds, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "tank-arena",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 6,
  kind: "action",
  minutes: 5,
  color: "#e0a030",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const tank = state.tanks.find((t) => t.seat === seat);
    if (!tank) return { kind: "wait", title: text.watching };
    if (state.phase === "table") {
      const more = !state.finalists && state.round + 1 < rounds(state);
      return { kind: "wait", title: text.points(tank.score), text: more ? text.nextYard : text.thatWasIt };
    }
    if (tank.status === "out") return { kind: "wait", title: text.decider, text: text.lastInLight };
    // Only this phone says which special shell is loaded. The TV shows no more than that there is one.
    const note =
      tank.status === "crane"
        ? text.steerCrane
        : tank.special
          ? text.special[tank.special]
          : tank.ammo > 0
            ? text.loaded(tank.ammo)
            : text.loading;
    return { kind: "pad", stick: "xy", a: text.fire, aOff: tank.status === "crane" || tank.ammo === 0, note };
  },
  loadView: () => import("./view/index.ts"),
});
