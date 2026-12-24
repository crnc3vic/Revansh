import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, shown, step } from "./sim/index.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "number-bets",
  texts,
  players: { min: 3, max: 8 },
  fillTo: 4,
  kind: "quiz",
  minutes: 9,
  color: "#38c6c0",
  options: OPTIONS,
  create,
  step,
  controls,
  bot,
  result,
  shown,
  loadView: () => import("./view/index.ts"),
});
