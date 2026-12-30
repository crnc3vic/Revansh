import type { HandCard, Lang, Layout } from "@gamerr/kit";
import {
  canKnock,
  dealId,
  hourOf,
  inReach,
  isFlustered,
  isStanding,
  type Player,
  playerAt,
  type State,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { skyOf } from "./sky.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat) as Player;
  if (state.phase === "score" || state.phase === "over") return score(state, me, text);
  if (!state.active.includes(seat)) return { kind: "wait", title: text.playoff, text: text.watchPlayoff };
  if (me.hand.length === 0) return { kind: "wait", title: text.yourLastCard, text: text.holdYourBreath };
  const standing = isStanding(state);
  return {
    kind: "hand",
    id: dealId(state),
    title: title(state, me, standing, text),
    cards: me.hand.map((card): HandCard => {
      const hour = hourOf(state, card);
      const can = state.phase === "intro" || (standing ? canKnock(state, seat, card) : inReach(state, card));
      return {
        key: String(card),
        face: hour === 0 ? "★" : String(hour),
        text: card === me.ready ? (can ? text.upNext : text.waits) : hour === 0 ? text.anyHour : can ? "" : text.later,
        color: hour === 0 ? "#f0a43a" : skyOf(hour).top,
        ...(can ? {} : { off: true }),
      };
    }),
  };
}

function title(state: Readonly<State>, me: Readonly<Player>, standing: boolean, text: Text): string {
  if (state.phase === "intro") return text.yourCards;
  if (isFlustered(me)) return text.tooManyTaps;
  if (standing) {
    return me.hand.some((c) => canKnock(state, me.seat, c)) ? text.knockItDown : text.nobodyHas(state.hour);
  }
  const last = ((state.hour - 1 + RULES.reach) % RULES.hours) + 1;
  return text.play(state.hour, last);
}

function score(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  if (state.playoff > 0) return { kind: "wait", title: text.playoff, text: text.lookAtTv };
  const how = state.winners.includes(me.seat) ? text.lastCardStood : text.cardsLeft(me.hand.length);
  return { kind: "wait", title: `+${me.gained}`, text: how };
}
