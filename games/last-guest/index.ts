import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, step } from "./sim/index.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "last-guest",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "quiz",
  minutes: 9,
  color: "#c8912e",
  options: OPTIONS,
  create,
  step,
  controls,
  bot,
  result,
  shown: (state) => state.shown,
  loadView: () => import("./view/index.ts"),
});
