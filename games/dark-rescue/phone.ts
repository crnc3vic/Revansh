import type { Lang, Layout } from "@gamerr/kit";
import { depths, inReach, type Player, type State } from "./sim/index.ts";
import type { Spot } from "./sim/mine.ts";
import { texts } from "./text/index.ts";

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = state.players.find((p) => p.seat === seat);
  if (!me) return { kind: "wait", title: text.watching };
  if (state.phase === "saved" || state.phase === "over")
    return {
      kind: "wait",
      title: state.stars.length > 0 ? text.saved : text.lost,
      text: state.phase === "saved" && state.depth + 1 < depths(state) ? text.next : text.thatWasAll,
    };
  if (state.phase === "lost")
    return { kind: "wait", title: text.lost, text: state.retries > 0 ? text.again : text.watchTv };
  const item = state.items[me.item];
  const idle = state.phase === "brief" || me.down > 0;
  return {
    kind: "pad",
    stick: "xy",
    a: text.use[item?.kind ?? "none"],
    // The lamp and the bell never need a rest.
    aOff: idle || (me.cool > 0 && item?.kind !== "lamp" && item?.kind !== "bell"),
    b: item ? text.drop : text.take,
    // Lights up beside a thing, and the line above says what that thing does.
    bOff: idle || (!item && inReach(state, me) < 0),
    note: note(state, me, lang),
  };
}

function note(state: Readonly<State>, me: Readonly<Player>, lang: Lang): string {
  const text = texts.in(lang);
  if (state.phase === "brief") return text.ready;
  if (me.down > 0) return text.down;
  const item = state.items[me.item];
  if (!item) {
    const near = state.items[inReach(state, me)];
    if (near) return text.hands[near.kind];
    return state.goat.mode === "tied" ? text.find : text.bring;
  }
  if (item.kind !== "horn" || me.hears === 0) return text.hands[item.kind];
  // How far it is stands only here. The TV shows no more than a glimmer.
  const badger = state.badgers.reduce((a, b) => (apart(b, me) < apart(a, me) ? b : a));
  return text.hears(where(me, state.goat), where(me, badger));
}

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const ARROWS = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"];

function where(me: Spot, it: Spot): string {
  const turn = Math.round(Math.atan2(it.y - me.y, it.x - me.x) / (Math.PI / 4));
  return `${ARROWS[(turn + 8) % 8]} ${Math.round(apart(me, it))}`;
}
