import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, shown, step } from "./sim/index.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "word-traps",
  texts,
  players: { min: 3, max: 8 },
  fillTo: 4,
  options: OPTIONS,
  kind: "talk",
  minutes: 12,
  color: "#e86a4a",
  create,
  step,
  controls,
  bot,
  result,
  shown,
  loadView: () => import("./view/index.ts"),
});
