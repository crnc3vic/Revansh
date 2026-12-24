import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, pieces, result, type State, stages, step } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "kart-racer",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 6,
  kind: "action",
  minutes: 4,
  color: "#f2b84b",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const kart = state.karts.find((k) => k.seat === seat);
    if (!kart) return { kind: "wait", title: text.watching };
    if (state.phase === "table") {
      return {
        kind: "wait",
        title: text.points(kart.score),
        text: state.stage + 1 < stages(state) ? text.nextRoad : text.thatWasAll,
      };
    }
    const scarf = "●".repeat(pieces(kart)) + "○".repeat(RULES.maxPieces - pieces(kart));
    const note = kart.lift > 0 ? text.onBalloon : `${scarf}  ${text.points(kart.score)}`;
    return { kind: "pad", stick: "xy", a: text.boost, aOff: pieces(kart) === 0, b: text.hop, note };
  },
  loadView: () => import("./view/index.ts"),
});
