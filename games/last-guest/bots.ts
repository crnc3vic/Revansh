import { type Input, input, mix, NO_INPUT, type Skill } from "@gamerr/kit";
import { TOPIC_IDS } from "@gamerr/kit/questions";
import { answerId, answerTime, type Player, playerAt, roomId, type State } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/** Chance to know an answer by level, seconds to think, and chance to remember a symbol. */
const SKILL: Record<Skill, { knows: readonly number[]; slow: number; recalls: number }> = {
  easy: { knows: [0.62, 0.4, 0.2], slow: 4.5, recalls: 0.72 },
  normal: { knows: [0.8, 0.55, 0.33], slow: 3, recalls: 0.86 },
  hard: { knows: [0.92, 0.75, 0.5], slow: 1.8, recalls: 0.95 },
};

type Luck = (what: number) => number;

export function bot(state: Readonly<State>, seat: number, skill: Skill): Input {
  const me = playerAt(state, seat);
  if (!me) return NO_INPUT;
  /** Stays the same for this bot and question, and is unrelated to all others. */
  const luck: Luck = (what) => mix(state.salt, seat, state.asked, what);
  switch (state.phase) {
    case "answer": {
      const when = Math.min(SKILL[skill].slow + luck(1) * 4, answerTime(state) - 1);
      if (me.answer !== null || state.age < when) return NO_INPUT;
      return input({ actions: [{ type: "choice", id: answerId(state), value: think(state, seat, skill, luck) }] });
    }
    case "keys":
      if (me.key !== null || state.age < 1.5 + luck(2) * 4) return NO_INPUT;
      return input({
        actions: [{ type: "choice", id: roomId(state), value: Math.floor(luck(3) * RULES.keyCount) }],
      });
    case "remember": {
      const n = me.recalled.length;
      if (n >= RULES.symbols || state.age < 1.2 + (n + luck(4)) * 1.1) return NO_INPUT;
      return input({ actions: [{ type: "card", id: roomId(state), card: `${recall(state, me, skill, luck)}` }] });
    }
    default:
      return NO_INPUT;
  }
}

/** A person either knows it or guesses. So does a bot, with one strong and one weak topic for the whole match. */
function think(state: Readonly<State>, seat: number, skill: Skill, luck: Luck): number {
  const { level, topic, right, answers } = state.question;
  const about = TOPIC_IDS.indexOf(topic);
  const favourite = (what: number) => Math.floor(mix(state.salt, seat, what) * TOPIC_IDS.length);
  const bonus = about === favourite(1) ? 0.15 : about === favourite(2) ? -0.15 : 0;
  if (luck(5) < (SKILL[skill].knows[level - 1] as number) + bonus) return right;
  return Math.floor(luck(6) * answers.length);
}

/** The next symbol, as far as the bot remembers it. */
function recall(state: Readonly<State>, me: Readonly<Player>, skill: Skill, luck: Luck): number {
  const n = me.recalled.length;
  const next = state.symbols[n] as number;
  if (!me.recalled.includes(next) && luck(10 + n) < SKILL[skill].recalls) return next;
  const left = Array.from({ length: RULES.allSymbols }, (_, i) => i).filter((i) => !me.recalled.includes(i));
  return left[Math.floor(luck(20 + n) * left.length)] as number;
}
