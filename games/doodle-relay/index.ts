import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, shown, step } from "./sim/index.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "doodle-relay",
  texts,
  players: { min: 4, max: 8 },
  fillTo: 5,
  kind: "talk",
  minutes: 9,
  color: "#2f8f86",
  options: OPTIONS,
  create,
  step,
  controls,
  bot,
  result,
  shown,
  loadView: () => import("./view/index.ts"),
});
