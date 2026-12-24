import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, outcome, result, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "dark-rescue",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "coop",
  minutes: 6,
  color: "#f0a63c",
  create,
  step,
  result,
  outcome,
  controls,
  bot,
  loadView: () => import("./view/index.ts"),
});
