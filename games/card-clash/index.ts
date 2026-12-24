import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "card-clash",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "table",
  minutes: 4,
  color: "#f0a43a",
  create,
  step,
  controls,
  bot,
  result,
  loadView: () => import("./view/index.ts"),
});
