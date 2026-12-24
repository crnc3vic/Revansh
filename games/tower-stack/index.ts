import { defineGame } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, type Player, pieceOf, result, type State, step, upcoming } from "./sim/index.ts";
import { texts } from "./text/index.ts";

const playerOf = (state: Readonly<State>, seat: number) => state.players.find((p) => p.seat === seat);

export default defineGame<State>({
  id: "tower-stack",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 4,
  color: "#f2a65a",
  create,
  step,
  result,
  bot: (state, seat, skill) => bot(state, playerOf(state, seat) as Player, skill),
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = playerOf(state, seat);
    if (!me) return { kind: "wait", title: text.watching };
    return {
      kind: "pad",
      stick: "x",
      a: text.turn,
      b: text.drop,
      note: text.next(text.pieces[(me.wait > 0 ? pieceOf : upcoming)(state, me).id]),
    };
  },
  loadView: () => import("./view/index.ts"),
});
