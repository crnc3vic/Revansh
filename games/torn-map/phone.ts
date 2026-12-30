import type { Lang, Layout } from "@gamerr/kit";
import { mapFor, pieces } from "./map.ts";
import type { Player, State } from "./sim/index.ts";
import { texts } from "./text/index.ts";

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = state.players.find((p) => p.seat === seat);
  if (!me) return { kind: "wait", title: text.watching };
  if (state.phase === "won" || state.phase === "lost" || state.phase === "over")
    return { kind: "wait", title: state.time > 0 ? text.won : text.lost, text: text.watchTv };
  const picture = mapFor(state, seat);
  return { kind: "pad", stick: "xy", note: note(state, me, lang), ...(picture ? { picture } : {}) };
}

/** What to do now. */
function note(state: Readonly<State>, me: Readonly<Player>, lang: Lang): string {
  const text = texts.in(lang);
  const mine = pieces(state, me.seat).length;
  const all = mine === state.maze.zones.length;
  if (state.phase === "rest") return text.next;
  if (state.phase === "look") return mine === 0 ? text.lookNone : all ? text.lookAll : text.look;
  if (me.through) return text.through;
  if (me.fallen > 0) return text.fallen;
  if (state.doorOpen) return text.goOut;
  if (me.brought) {
    const missing = state.players.filter((p) => !p.brought).length;
    return all ? text.waitingAlone(missing) : text.waiting(missing);
  }
  if (me.hasKey) return text.bring;
  return all ? text.findAlone : text.find;
}
