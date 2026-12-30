import { defineGame, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import {
  bowlerOf,
  bowlId,
  create,
  isPlayed,
  type Pin,
  type Player,
  result,
  type Side,
  type State,
  step,
  stepId,
} from "./sim/index.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "dodge-pins",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 6,
  kind: "aim",
  minutes: 4,
  color: "#e2674a",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang) {
    const text = texts.in(lang);
    const me = state.players.find((p) => p.seat === seat);
    if (!me) return { kind: "wait", title: text.watching, text: text.lookUp };
    if (bowlerOf(state) === seat) return bowling(state, me, text);
    const pin = state.pins.find((p) => p.seat === seat);
    if (pin) return standing(state, me, pin, text);
    const bowler = state.players.find((p) => p.seat === bowlerOf(state));
    return { kind: "wait", title: text.playoffWait(bowler?.name ?? ""), text: text.lookUp };
  },
  loadView: () => import("./view/index.ts"),
});

function bowling(state: Readonly<State>, me: Player, text: Text): Layout {
  switch (state.phase) {
    case "line":
      return { kind: "wait", title: text.youBowl, text: text.ballComesNext };
    case "choose":
      if (!state.shot) return { kind: "flick", id: bowlId(state), title: text.flick, hint: text.flickHint };
      return { kind: "wait", title: text.aimed, text: text.lookUp };
    case "roll":
      return { kind: "wait", title: text.onItsWay, text: text.lookUp };
    default:
      return {
        kind: "wait",
        title: state.felled > 0 ? text.gotPins(state.felled) : text.gotNone,
        text: gains(me, text),
      };
  }
}

const SIDE_KEYS = ["left", "stay", "right"] as const;

function standing(state: Readonly<State>, me: Player, pin: Pin, text: Text): Layout {
  switch (state.phase) {
    case "line":
      return { kind: "wait", title: text.getReady, text: text.youArePin };
    case "choose":
      if (pin.pick !== null) break;
      return {
        kind: "choices",
        id: stepId(state),
        title: text.whereTo,
        look: "row",
        options: SIDE_KEYS.map((key, i) => ({ text: text.sides[key], detail: neighbour(state, pin, i - 1, text) })),
      };
    case "roll":
      break;
    default: {
      const title =
        pin.fell === "clash"
          ? text.clashed
          : pin.fell === "ball"
            ? text.hit
            : pin.fell === "domino"
              ? text.tookAlong
              : text.standing;
      return { kind: "wait", title, text: gains(me, text) };
    }
  }
  return { kind: "wait", title: text.youGo[SIDE_KEYS[(pin.pick ?? 0) + 1] as "stay"], text: text.lookUp };
}

/** The points of this ball, and all of them. */
const gains = (me: Player, text: Text): string =>
  me.gained > 0 ? `+${me.gained} · ${text.points(me.score)}` : text.points(me.score);

/** Who stands one step to this side now. */
function neighbour(state: Readonly<State>, me: Pin, side: number, text: Text): string {
  if ((side as Side) === 0) return text.yourSpot;
  const there = state.pins.find((p) => p.row === me.row && p.from === me.from + side);
  if (!there) return text.free;
  if (!isPlayed(there)) return text.woodThere;
  return text.standsThere(state.players.find((p) => p.seat === there.seat)?.name ?? "");
}
