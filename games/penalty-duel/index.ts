import { defineGame, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, type Player, result, type State, shooterOf, sideKey, step } from "./sim/index.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "penalty-duel",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 5,
  kind: "aim",
  minutes: 4,
  color: "#e4572e",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = state.players.find((p) => p.seat === seat);
    if (!me) return { kind: "wait", title: text.watching };
    if (shooterOf(state) === seat) return shooting(state, me, text);
    return {
      kind: "pad",
      stick: "xy",
      a: text.dive,
      aOff: me.dive !== null || state.phase === "after",
      note: keeping(state, me, text),
    };
  },
  loadView: () => import("./view/index.ts"),
});

function shooting(state: Readonly<State>, me: Player, text: Text): Layout {
  switch (state.phase) {
    case "tip":
      return {
        kind: "choices",
        id: `tip-${state.kick}`,
        title: text.yourKick,
        options: [text.sides.left, text.sides.middle, text.sides.right],
      };
    case "aim":
      return {
        kind: "flick",
        id: `kick-${state.kick}`,
        title: text.flick,
        hint: text.theyHear(text.loudSides[sideKey(state.told)]),
      };
    case "run":
    case "fly":
      return { kind: "wait", title: text.hereGoes, text: text.straightFace };
    default:
      if (state.outcome === "over") return { kind: "wait", title: text.over, text: text.softer };
      if (state.outcome === "wide") return { kind: "wait", title: text.wide, text: text.straighter };
      if (state.outcome === "post") return { kind: "wait", title: text.post, text: text.soClose };
      return { kind: "wait", title: me.gained > 0 ? `+${me.gained}` : text.allSaved, text: text.points(me.score) };
  }
}

function keeping(state: Readonly<State>, me: Player, text: Text): string {
  if (state.phase === "after" || state.phase === "over") {
    if (me.fate === "saved") return me.gained > 0 ? `${text.savedIt} +${me.gained}` : text.savedIt;
    return me.fate === "beaten" ? text.beaten : text.missedGoal;
  }
  return me.tip === null ? text.waitForTip : text.tip(text.loudSides[sideKey(me.tip)]);
}
