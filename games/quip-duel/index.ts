import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, shown, step } from "./sim/index.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "quip-duel",
  texts,
  players: { min: 3, max: 8 },
  fillTo: 4,
  audience: true,
  kind: "talk",
  minutes: 8,
  color: "#ffb03a",
  options: OPTIONS,
  create,
  step,
  controls,
  bot,
  result,
  shown,
  loadView: () => import("./view/index.ts"),
});
