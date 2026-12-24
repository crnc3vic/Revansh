import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, shown, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "doodle-bluff",
  texts,
  players: { min: 3, max: 8 },
  fillTo: 5,
  kind: "talk",
  minutes: 6,
  color: "#e0913a",
  create,
  step,
  controls,
  bot,
  result,
  shown,
  loadView: () => import("./view/index.ts"),
});
