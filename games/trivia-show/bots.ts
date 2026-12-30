import { type Input, input, mix, NO_INPUT, type Rng, rand, type Skill } from "@gamerr/kit";
import { TOPIC_IDS } from "@gamerr/kit/questions";
import {
  answerId,
  callId,
  mayAnswer,
  mayCall,
  type Player,
  pickId,
  playerOf,
  type Question,
  type State,
  settling,
  stakes,
  targets,
  UNDECIDED,
} from "./sim/index.ts";

const SKILL = {
  easy: { knows: [0.48, 0.27, 0.1], slow: 5.5, judges: 0.35 },
  normal: { knows: [0.56, 0.34, 0.15], slow: 4.8, judges: 0.3 },
  hard: { knows: [0.73, 0.48, 0.27], slow: 3.2, judges: 0.19 },
} as const;

/** How often people are wrong on each level, before a bot has seen anyone play. */
const USUALLY_WRONG = [0.15, 0.34, 0.5];

/** How far above break-even a call must look before a bot makes it. */
const CAUTION = 0.02;

const choice = (id: string, value: number): Input => input({ actions: [{ type: "choice", id, value }] });

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerOf(state, seat) as Player;
  /** A number that stays the same for this bot and question, and is unrelated to all others. */
  const luck = (what: number, when = state.asked) => mix(state.seed, seat, when, what);
  if (state.phase === "pick" && state.picker === seat && state.topic === null) {
    if (state.t < 1.5 + luck(1, state.round) * 2) return NO_INPUT;
    const favourite = state.offer.indexOf(TOPIC_IDS[Math.floor(luck(2, 0) * TOPIC_IDS.length)] as never);
    return choice(pickId(state), Math.max(0, favourite));
  }
  if (state.phase !== "answer" && state.phase !== "call") return NO_INPUT;
  const { slow } = SKILL[skill];

  if (state.phase === "answer" && me.answer === null && mayAnswer(state, seat)) {
    if (state.t < slow + luck(3) * 5) return NO_INPUT;
    return choice(answerId(state), think(state, skill, luck));
  }
  if (me.call !== UNDECIDED || !mayCall(state, seat) || settling(state, me)) return NO_INPUT;
  const since = state.phase === "answer" ? state.t - me.answeredAt : state.t;
  if (since < 1 + luck(4) * 3) return NO_INPUT;
  return choice(callId(state), doubt(state, seat, skill, rng));
}

/** A person either knows it or guesses. So does a bot, with a chance that depends on level and topic. */
function think(state: Readonly<State>, skill: Skill, luck: (what: number, when?: number) => number): number {
  const { level, topic, right, options } = state.question as Question;
  const about = TOPIC_IDS.indexOf(topic);
  const good = Math.floor(luck(2, 0) * TOPIC_IDS.length);
  const bad = Math.floor(luck(5, 0) * TOPIC_IDS.length);
  const chance = (SKILL[skill].knows[level - 1] as number) + (about === good ? 0.15 : about === bad ? -0.15 : 0);
  return luck(6) < chance ? right : Math.floor(luck(7) * options.length);
}

/** Points at whoever has been wrong most often, if that seems to pay. Sees only what the TV has shown. */
function doubt(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): number {
  const { good, bad } = stakes(state);
  const usual = USUALLY_WRONG[(state.question as Question).level - 1] as number;
  const breakEven = bad / (good + bad);
  let best = 0;
  let edge = CAUTION;
  targets(state, seat).forEach((target, i) => {
    const rival = playerOf(state, target) as Player;
    const seen = rival.right + rival.wrong;
    const record = (rival.wrong + 1.2) / (seen + 3) - 0.4;
    const guess = usual + record * 0.8 + (rand(rng) - 0.5) * 2 * SKILL[skill].judges;
    if (guess - breakEven > edge) {
      edge = guess - breakEven;
      best = i + 1;
    }
  });
  return best;
}
