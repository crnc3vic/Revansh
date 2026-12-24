import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, result, rounds, type State, step, tiedAtTop } from "./sim/index.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "bomb-maze",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 5,
  color: "#ffc42e",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = state.players.find((p) => p.seat === seat);
    if (!me) return { kind: "wait", title: text.watching };
    if (state.phase === "table" || state.phase === "over") {
      const more = state.round + 1 < rounds(state);
      const tied = tiedAtTop(state);
      return {
        kind: "wait",
        title: text.points(me.score),
        text: more
          ? text.nextTable
          : tied.length === 0 || state.decider
            ? text.thatWasAll
            : tied.includes(seat)
              ? text.tiedYou
              : text.tiedOthers,
      };
    }
    return {
      kind: "pad",
      stick: "xy",
      a: text.drop,
      aOff: !me.alive,
      b: me.trick ? text.items[me.trick] : text.trick,
      bOff: !me.alive || !me.trick,
      note: note(state, seat, text),
    };
  },
  loadView: () => import("./view/index.ts"),
});

/** The secret line: what the next parcel will be. The trick in hand stands on its button. */
function note(state: Readonly<State>, seat: number, text: Text): string {
  const me = state.players.find((p) => p.seat === seat);
  if (!me || state.phase === "won") return "";
  if (me.out) return text.out;
  if (!me.alive) return text.backIn(Math.max(1, Math.ceil(me.wait)));
  return state.phase === "lights" ? "" : text.next(text.items[me.bag[0] ?? "reach"]);
}
