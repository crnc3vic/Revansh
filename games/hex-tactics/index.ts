import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { controls } from "./phone.ts";
import { create, type Player, playerOf, result, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "hex-tactics",
  texts,
  players: { min: 2, max: 6 },
  fillTo: 4,
  kind: "table",
  minutes: 5,
  color: "#8fbf4d",
  create,
  step,
  result,
  bot: (state, seat, skill, rng) => bot(state, playerOf(state, seat) as Player, skill, rng),
  controls(state, seat, lang) {
    const me = playerOf(state, seat);
    if (!me) return { kind: "wait", title: texts.in(lang).watching };
    return controls(state, me, lang);
  },
  loadView: () => import("./view/index.ts"),
});
