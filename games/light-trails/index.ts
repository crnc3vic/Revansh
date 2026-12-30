import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { type Boat, create, result, type State, step } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "light-trails",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 5,
  kind: "action",
  minutes: 4,
  color: "#3fd0c0",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const boat = state.boats.find((b) => b.seat === seat) as Boat;
    if (state.phase === "table" || state.phase === "over") {
      return {
        kind: "wait",
        title: text.points(boat.score),
        text: boat.gained > 0 ? text.gained(boat.gained) : text.gainedNothing,
      };
    }
    // A ghost keeps the same stick and button, because new ones would drop the thumb.
    return {
      kind: "pad",
      stick: "x",
      a: text.burst,
      aOff: !boat.bursting && boat.glow < RULES.burstNeeds,
      note: !boat.afloat ? text.ghost : boat.glow < RULES.shieldNeeds ? text.noShield : text.shield,
    };
  },
  loadView: () => import("./view/index.ts"),
});
