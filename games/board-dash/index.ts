import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "board-dash",
  texts,
  players: { min: 2, max: 6 },
  fillTo: 4,
  kind: "table",
  minutes: 5,
  color: "#5fa88f",
  create,
  step,
  controls,
  bot,
  result,
  loadView: () => import("./view/index.ts"),
});
