import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, races, result, running, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "micro-racers",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 6,
  kind: "action",
  minutes: 5,
  color: "#ff8a4c",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const car = state.cars.find((c) => c.seat === seat);
    if (!car) return { kind: "wait", title: text.watching };
    if (state.phase === "table") {
      return {
        kind: "wait",
        title: text.points(car.score),
        text: state.race + 1 < races(state) ? text.nextTrack : text.thatWasAll,
      };
    }
    const place = running(state).indexOf(car) + 1;
    return { kind: "pad", stick: "x", a: text.drift, note: state.phase === "race" ? text.place(place) : "" };
  },
  loadView: () => import("./view/index.ts"),
});
