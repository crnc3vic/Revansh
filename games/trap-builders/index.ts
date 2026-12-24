import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, reach, result, roomOf, type State, step } from "./sim/index.ts";
import { KINDS } from "./sim/pieces.ts";
import { OPTIONS } from "./sim/rules.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "trap-builders",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 5,
  color: "#ff9e6b",
  options: OPTIONS,
  create,
  step,
  result,
  bot,
  shown: (state) => [roomOf(state).id],
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = state.players.find((p) => p.seat === seat);
    if (!me) return { kind: "wait", title: text.watching };
    if (state.phase === "pick" && !me.holds) {
      const offer = state.offers[reach(state, me)];
      return {
        kind: "pad",
        stick: "xy",
        a: text.take,
        aOff: !offer,
        // It is here already, so that the pad stays the same when the thing is taken.
        b: text.turn,
        bOff: true,
        note: offer ? text.holding(offer.kind) : text.pickNote,
      };
    }
    if (me.holds && (state.phase === "pick" || (state.phase === "place" && !me.done))) {
      return {
        kind: "pad",
        stick: "xy",
        a: text.putDown,
        aOff: state.phase === "pick" || !me.fits,
        b: text.turn,
        bOff: KINDS[me.holds].turns < 2,
        note: text.holding(me.holds),
      };
    }
    // From here on the layout stays the same, so that a thumb can rest on it before the start.
    const note =
      state.phase === "over"
        ? text.overNote
        : state.duel
          ? me.plays
            ? text.duelNote
            : text.duelWatch
          : state.phase === "tally"
            ? text.runNote(me.score)
            : state.phase !== "race"
              ? text.getReady
              : me.status === "home"
                ? text.homeNote
                : me.status === "limp"
                  ? text.limpNote
                  : me.button >= 0
                    ? text.hasButton
                    : text.runNote(me.score);
    return { kind: "pad", stick: "x", a: text.jump, aOff: state.phase !== "race" || (state.duel && !me.plays), note };
  },
  loadView: () => import("./view/index.ts"),
});
