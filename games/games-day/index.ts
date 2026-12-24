import { defineGame, type Lang, type Layout } from "@gamerr/kit";
import { bot } from "./bots.ts";
import { create, find, marks, result, type State, step } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { flickId } from "./sim/stones.ts";
import { texts } from "./text/index.ts";

export default defineGame<State>({
  id: "games-day",
  texts,
  players: { min: 2, max: 8 },
  fillTo: 6,
  kind: "aim",
  minutes: 4,
  color: "#5cc4e8",
  create,
  step,
  result,
  bot,
  controls,
  loadView: () => import("./view/index.ts"),
});

/** By `off` of a runner. */
const PACE = { "-1": "early", 0: "good", 1: "late" } as const;

function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = find(state, seat);
  const { contest: c, phase } = state;
  if (!me) return { kind: "wait", title: text.watching };
  if (phase === "table") {
    const next = state.program[state.at + 1];
    const news = [me.gain > 0 ? text.youWon(me.gain) : "", next ? text.next(text.events[next].name) : ""];
    return {
      kind: "wait",
      title: text.headStart(me.start),
      text: news.filter(Boolean).join(" "),
    };
  }
  if (phase === "podium" || phase === "over") {
    const place = c.kind === "chase" ? (c.chasers.find((r) => r.seat === seat)?.place ?? 0) : 0;
    return { kind: "wait", title: place === 1 ? text.gold : text.whatAChase, text: text.lookAtTv };
  }
  const live = phase === "play";
  const mine = marks(c).find((m) => m.seat === seat);
  const mark = !live ? text.warmUp : mine ? text.marks[mine.unit](mine.shown) : "";
  switch (c.kind) {
    case "dash": {
      const r = c.runners.find((q) => q.seat === seat);
      const note = live && r && r.home === null && r.steps > 2 ? text.pace[PACE[r.off]] : mark;
      return { kind: "pad", stick: "none", a: text.left, b: text.right, note };
    }
    case "hammer":
      return { kind: "pad", stick: "none", a: text.spin, note: mark };
    case "stones": {
      if (live && c.thrown.includes(seat)) return { kind: "wait", title: mark, text: text.watchStones };
      return {
        kind: "flick",
        id: live ? flickId(c) : "stone-warm-up",
        title: live ? text.stone(c.end + 1, RULES.stones.ends) : text.getReady,
        hint: text.flickHint,
      };
    }
    case "tower":
      return { kind: "pad", stick: "x", a: text.addTin, note: mark };
    case "chase": {
      const wait = (c.chasers.find((r) => r.seat === seat)?.delay ?? 0) - c.clock;
      const note = wait > 0 ? text.goIn(wait) : "";
      return { kind: "pad", stick: "none", a: text.jump, b: text.duck, note };
    }
  }
}
