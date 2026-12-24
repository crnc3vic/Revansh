import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, outcome, result, type State, shown, step } from "./sim/index.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "echo-clue",
  texts,
  players: { min: 3, max: 8 },
  fillTo: 4,
  audience: true,
  options: OPTIONS,
  kind: "coop",
  minutes: 10,
  color: "#56e0c8",
  create,
  step,
  controls,
  bot,
  result,
  outcome,
  shown,
  loadView: () => import("./view/index.ts"),
});
