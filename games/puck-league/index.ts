import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, type Figure, result, type State, step, TEAM_IDS } from "./sim/index.ts";
import { texts } from "./text/index.ts";

const figureOf = (state: Readonly<State>, seat: number) => state.figures.find((f) => f.seat === seat);

export default defineGame<State>({
  id: "puck-league",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 5,
  color: "#a99bff",
  create,
  step,
  result,
  bot: (state, seat, skill, rng) => bot(state, figureOf(state, seat) as Figure, skill, rng),
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = figureOf(state, seat);
    if (!me) return { kind: "wait", title: text.watching };
    const { goals, team } = { goals: state.goals, team: me.team };
    const side = team === 0 ? text.defendLeft : text.defendRight;
    const started = state.time > 0;
    return {
      kind: "pad",
      stick: "xy",
      a: started && state.figures[state.puck.owner] !== me ? text.lunge : text.shoot,
      note: `${text.teams[TEAM_IDS[team]]}, ${started ? `${goals[team]}–${goals[team === 0 ? 1 : 0]}` : side}`,
    };
  },
  loadView: () => import("./view/index.ts"),
});
