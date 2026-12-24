import type { HandCard, Lang, Layout } from "@gamerr/kit";
import {
  answerId,
  answersIn,
  isRight,
  nameOf,
  type Player,
  placed,
  plan,
  playerAt,
  revealed,
  roomId,
  type State,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";
import { KEYS, SYMBOLS } from "./symbols.ts";
import type { Text } from "./text/en.ts";
import { texts } from "./text/index.ts";

const wait = (title: string, text?: string): Layout => ({ kind: "wait", title, ...(text ? { text } : {}) });

export function controls(state: Readonly<State>, seat: number, lang: Lang): Layout {
  const text = texts.in(lang);
  const me = playerAt(state, seat);
  if (!me) return wait(text.watching);
  switch (state.phase) {
    case "read":
      return wait(text.readTv, me.alive ? text.youLive : text.youHaunt);
    case "answer": {
      const answers = answersIn(state, lang);
      return {
        kind: "choices",
        id: answerId(state),
        title: me.alive ? text.yourAnswer : text.ghostAnswer,
        options: answers,
        look: "grid",
        ...(me.answer === null ? {} : { picked: me.answer }),
      };
    }
    case "right": {
      if (!revealed(state)) return wait(text.look);
      const verdict = isRight(state, me)
        ? text.right(me.gained)
        : text.itWas(answersIn(state, lang)[state.question.right] as string);
      return wait(verdict, me.inDanger ? text.toDanger : undefined);
    }
    case "door":
      if (!me.inDanger) return wait(text.look, text.playAlong(RULES.watcher));
      return wait(text.danger, state.room === "keys" ? text.keysRule : text.memoryRule);
    case "keys":
      return {
        kind: "choices",
        id: roomId(state),
        title: me.inDanger ? text.takeKey : text.findTrap(RULES.watcher),
        options: KEYS.map(text.key),
        ...(me.key === null ? {} : { picked: me.key }),
      };
    case "look":
      return wait(text.remember, text.fiveSymbols);
    case "remember":
      return recall(state, me, text);
    case "fate":
      if (!revealed(state)) return wait(text.look);
      return fate(state, me, text);
    case "corridor":
      return wait(me.alive ? text.youLive : text.youHaunt, me.alive ? text.runLiving : text.runGhost);
    case "walk":
      if (!revealed(state)) return wait(text.look);
      if (me.swapped !== null)
        return me.alive
          ? wait(text.youSnatched(nameOf(state, me.swapped)), text.runLiving)
          : wait(text.wasSnatched(nameOf(state, me.swapped)), text.runGhost);
      return wait(text.stepOf(me.step, plan(state).door), me.alive ? text.runLiving : text.runGhost);
    case "leave":
    case "over":
      return state.winner === seat ? wait(text.youLeave) : wait(text.leaves(nameOf(state, state.winner ?? -1)));
  }
}

function recall(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  return {
    kind: "hand",
    id: roomId(state),
    title: me.recalled.length < RULES.symbols ? text.inOrder(me.recalled.length + 1) : text.allPlaced,
    cards: SYMBOLS.map((icon, i): HandCard => {
      const place = me.recalled.indexOf(i);
      return { key: `${i}`, face: "", icon, on: place >= 0, ...(place >= 0 ? { text: `${place + 1}.` } : {}) };
    }),
    ...(me.recalled.length > 0 ? { button: text.takeBack } : {}),
  };
}

function fate(state: Readonly<State>, me: Readonly<Player>, text: Text): Layout {
  const count = state.room === "memory" ? text.placed(placed(state, me), RULES.symbols) : undefined;
  if (me.lost) return wait(text.youDied, count ?? text.nowGhost);
  if (me.inDanger) return wait(text.youSurvived, count);
  return me.gained > 0 ? wait(text.right(me.gained), count) : wait(text.look, count);
}
