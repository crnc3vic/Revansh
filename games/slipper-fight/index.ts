import { defineGame, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, inHand, islandOf, lineShare, lineSize, result, type State, step } from "./sim/index.ts";
import { target } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "slipper-fight",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 5,
  kind: "action",
  minutes: 5,
  color: "#1f9fb5",
  create,
  step,
  result,
  bot,
  controls(state, seat, lang): Layout {
    const text = texts.in(lang);
    const me = state.players.find((p) => p.seat === seat);
    if (!me) return { kind: "wait", title: text.watching };
    if (state.phase === "vote" || state.phase === "help") {
      const vote = state.votes.find((v) => v.seat === seat);
      if (!vote) return { kind: "wait", title: text.voted, text: text.waitVotes };
      const modes = state.phase === "vote";
      return {
        kind: "choices",
        id: state.phase,
        title: modes ? text.askMode : text.askHelp,
        options: modes
          ? state.modes.map((m) => ({
              text: text.modes[m],
              detail: text.rules[m](target(m, state.players.length, state.quick)),
            }))
          : [text.noHelp, text.yesHelp],
        ...(vote.value >= 0 ? { picked: vote.value } : {}),
      };
    }
    return { kind: "pad", stick: "xy", ...buttons(state, me, text), note: note(state, me, text) };
  },
  loadView: () => import("./view/index.ts"),
});

/** What the buttons do now. A slap is not named, because in a scuffle the label would flicker. */
function buttons(state: Readonly<State>, me: State["players"][number], text: Text) {
  const mine = state.slippers.filter((s) => s.seat === me.seat && !s.extra);
  const empty = inHand(state, me) === 0;
  const has = (power: "string" | "call") => me.powers.includes(power);
  const steers = has("string") && mine.some((s) => s.state === "out");
  const idle = state.phase !== "fight" || me.status === "out";
  return {
    a: steers ? text.steer : !empty ? text.throw : has("call") ? text.jump : text.call,
    b: text.dash,
    aOff: idle || (empty && !has("call") && mine.every((s) => s.state === "home")),
    bOff: idle || me.dashRest > 0,
  };
}

/** The most useful thing to know now, in one line. */
function note(state: Readonly<State>, me: State["players"][number], text: Text): string {
  if (me.status === "out") return me.timer > 0 ? text.soonBack : text.outNote;
  if (state.mode === "hide" && !state.finalists) {
    if (me.hidden) return state.phase === "fight" ? text.stayNote : text.hiddenNote;
    if (state.hunters.includes(me.seat)) return state.phase === "fight" ? text.huntNote : text.huntSoon;
  }
  if (me.dizzy > 0) return text.dizzyNote;
  if (me.outFor > 0.1 && lineShare(lineSize(state), me.x, me.y) > 1) return text.outsideNote;
  const down = state.slippers.some((s) => s.seat === me.seat && s.state === "floor");
  if (down && inHand(state, me) === 0) return me.powers.includes("call") ? text.jumpNote : text.callNote;
  const { powers } = me;
  if (powers.at(-1) === "string") return text.bendNote;
  if (powers.length > 0) return powers.map((p) => text.powers[p]).join(" · ");
  return state.round === 0 && state.phase === "ready" ? text.islands[islandOf(state).id] : text.points(me.score);
}
