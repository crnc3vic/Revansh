import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { type Crab, create, held, outcome, result, STAGE, type State, step } from "./sim/index.ts";
import { texts } from "./text/index.ts";

const crabOf = (state: Readonly<State>, seat: number) => state.crabs.find((c) => c.seat === seat);

export default defineGame<State>({
  id: "block-builders",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "coop",
  minutes: 5,
  color: "#e0683c",
  create,
  step,
  result,
  outcome,
  bot: (state, seat, skill, rng) => bot(state, crabOf(state, seat) as Crab, skill, rng),
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = crabOf(state, seat);
    if (!me) return { kind: "wait", title: text.watching };
    const load = held(state, me);
    // The one secret of the game. It stays on this phone until the player shouts it.
    const wishes = state.plots
      .map((p, i) => ({ p, house: i + 1 }))
      .filter(({ p }) => p.owner === seat && !p.told && (p.stage === STAGE.roof || p.stage === STAGE.door))
      .map(({ p, house }) => text.wish(house, p.sign));
    const note =
      state.phase === "intro"
        ? text.getReady
        : state.phase !== "work"
          ? text.docked
          : wishes.length > 0
            ? text.shout + wishes.join(" · ")
            : load
              ? text.holding[load.kind]
              : "";
    return {
      kind: "pad",
      stick: "xy",
      a: load ? text.put : text.grab,
      b: load ? text.throw : text.dash,
      // Two carry a beam, and nobody throws it.
      ...(load?.kind === "beam" ? { bOff: true } : {}),
      ...(note ? { note } : {}),
    };
  },
  loadView: () => import("./view/index.ts"),
});
