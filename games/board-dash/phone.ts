import type { Lang, Layout } from "@gamerr/kit";
import { cardId, dieId, isHome, type Move, type Player, playerAt, type State, toGo } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  switch (state.phase) {
    case "roll":
      if (me.gift) return wait(text.gift(text.cards[me.gift].name), text.cards[me.gift].text);
      return wait(text.newDice, text.toLily(toGo(me)));
    case "choose":
      return choose(state, me, text);
    case "show":
    case "hop":
    case "zip":
    case "knock":
    case "land":
      return me.move ? story(state, me, me.move, text) : wait(text.lookAtTv);
    case "duelEnd":
      return wait(text.lookAtTv);
    case "duel": {
      const i = state.duel.tied.indexOf(seat);
      if (i < 0) return wait(text.aTie, text.theyLeap);
      if (state.duel.leaps[i] === null) return { kind: "pad", stick: "none", a: text.leap, note: text.whenToLeap };
      return wait(text.youLeapt, text.lookAtTvNow);
    }
    case "over":
      if (state.winner === seat) return wait(text.lilyIsYours);
      return wait(
        text.wins(playerAt(state, state.winner ?? -1)?.name),
        isHome(me) ? text.soClose : text.stonesShort(toGo(me)),
      );
  }
}

function choose(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  if (me.die === null)
    return {
      kind: "choices",
      id: dieId(state),
      title: text.takeDie(toGo(me)),
      options: state.dice.map((value) => {
        const note = leadsTo(state, me, me.pos + value, text);
        return note ? { text: String(value), detail: note } : String(value);
      }),
    };
  const value = state.dice[me.die] as number;
  if (!me.ready)
    return {
      kind: "choices",
      id: cardId(state),
      title: text.playCard(value),
      options: [...me.hand.map((c) => ({ text: text.cards[c].name, detail: text.cards[c].text })), text.noCard],
    };
  return wait(text.youTake(value), me.card ? text.withCard(text.cards[me.card].name) : text.straightFace);
}

function leadsTo(state: Readonly<State>, me: Readonly<Player>, pos: number, { leadsTo: to }: Text): string {
  if (pos >= RULES.goal) return to.lily;
  switch (state.path[pos]) {
    case "lantern":
      return me.hand.length >= RULES.handSize ? to.fullLantern : to.lantern;
    case "toadstool":
      return to.toadstool(RULES.toadstool);
    case "slime":
      return to.slime(RULES.slime);
    default:
      return "";
  }
}

function story(state: Readonly<State>, me: Readonly<Player>, m: Readonly<Move>, text: Text): Layout {
  if (state.phase === "show" || state.phase === "hop") {
    if (m.steps === 0) return wait(text.elbowedOut, text.keptWholeDie);
    return wait(text.steps(m.steps), m.sharedWith === 0 ? text.dieAllYours : text.sharedWith(m.sharedWith));
  }
  if (state.phase === "land") {
    if (m.lantern) return wait(text.newCard(text.cards[m.lantern].name), text.cards[m.lantern].text);
    if (m.slide > 0) return wait(text.boing, text.stonesAhead(m.slide));
    if (m.slide < 0) return wait(text.slippery, text.backAlongPath);
  }
  if (state.phase !== "zip" && m.knockedBy.length > 0) return wait(text.pushedOff, text.jumpedFurther);
  if (m.zip > 0) return wait(text.zip, text.stonesFurther(m.zip));
  return wait(isHome(me) ? text.reachedLily : text.stonesToGo(toGo(me)));
}
