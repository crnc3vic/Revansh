import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, result, type State, shown, step } from "./sim/index.ts";
import { OPTIONS, TEAMS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "mind-dial",
  texts,
  players: { min: 4, max: 8 },
  fillTo: 4,
  audience: true,
  teams: TEAMS,
  options: OPTIONS,
  kind: "talk",
  minutes: 12,
  color: "#f2a65a",
  create,
  step,
  controls,
  bot,
  result,
  shown,
  loadView: () => import("./view/index.ts"),
});
