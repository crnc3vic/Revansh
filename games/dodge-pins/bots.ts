import { type Input, input, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { bowlerOf, bowlId, type Pin, type Side, type State, stepId } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

interface Level {
  /** Spread of the aim at the pins, in spots. */
  sway: number;
  /** Share of the balls and of the steps that are thought about. The others are a whim. */
  thinks: number;
  /** Seconds until it acts, on average, after a first look. */
  pause: number;
}

export const LEVELS: Record<Skill, Level> = {
  easy: { sway: 0.75, thinks: 0.3, pause: 2.2 },
  normal: { sway: 0.36, thinks: 0.65, pause: 1.8 },
  hard: { sway: 0.16, thinks: 0.95, pause: 1.4 },
};

const SIDES: Side[] = [-1, 0, 1];
/** How often people step to each side, and stay. */
const HABIT = { "-1": 0.33, "0": 0.34, "1": 0.33 } as const;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const level = LEVELS[skill];
  if (state.phase !== "choose" || state.t < 0.9 || rand(rng) > STEP / level.pause) return NO_INPUT;
  if (bowlerOf(state) === seat) return state.shot ? NO_INPUT : bowl(state, level, rng);
  const me = state.pins.find((p) => p.seat === seat);
  if (!me || me.pick !== null) return NO_INPUT;
  const side = rand(rng) < level.thinks ? dodge(state, me, rng) : (SIDES[Math.floor(rand(rng) * 3)] as Side);
  return input({ actions: [{ type: "choice", id: stepId(state), value: side + 1 }] });
}

/** Aims where most pins may stand after the hop, but not always at the very best place. */
function bowl(state: Readonly<State>, level: Level, rng: Rng): Input {
  let x = rand(rng) * 4 - 2;
  if (rand(rng) < level.thinks) {
    let most = 0;
    for (let at = -2.5; at <= 2.5; at += 0.25) {
      const worth = expected(state.pins, at) * (0.8 + rand(rng) * 0.4);
      if (worth > most) {
        most = worth;
        x = at;
      }
    }
  }
  const wobble = (rand(rng) + rand(rng) + rand(rng) - 1.5) * 2 * level.sway;
  const flick = {
    type: "flick",
    id: bowlId(state),
    angle: (x + wobble) / RULES.aim,
    speed: 2 + rand(rng) * 4,
    curve: rand(rng) - 0.5,
  } as const;
  return input({ actions: [flick] });
}

/** Pins that a straight ball meets here, as far as anybody can know before the hop. */
function expected(pins: readonly Pin[], at: number): number {
  let sum = 0;
  for (const pin of pins)
    for (const side of pin.seat < 0 ? ([0] as const) : SIDES)
      if (Math.abs(pin.from + side - at) < RULES.reach) sum += pin.seat < 0 ? 1 : HABIT[side];
  return sum;
}

/** Weighs the neighbours against the ball. */
function dodge(state: Readonly<State>, me: Pin, rng: Rng): Side {
  const bowler = state.players.find((p) => p.seat === bowlerOf(state));
  let best: Side = 0;
  let least = Number.POSITIVE_INFINITY;
  for (const side of SIDES) {
    const x = me.from + side;
    let alone = 1;
    for (const q of state.pins) {
      if (q === me || q.row !== me.row) continue;
      const way = x - q.from;
      if (Math.abs(way) > 1) continue;
      // A wooden pin never leaves its spot.
      alone *= q.seat < 0 ? (way === 0 ? 0 : 1) : 1 - HABIT[String(way) as keyof typeof HABIT];
    }
    // Balls like the middle, and bowlers repeat themselves.
    let ball = 0.34 - 0.07 * Math.abs(x);
    for (const aim of bowler?.aims ?? []) if (Math.abs(aim - x) < 0.8) ball += 0.12;
    const risk = 1 - alone * (1 - ball) + rand(rng) * 0.25;
    if (risk < least) {
      least = risk;
      best = side;
    }
  }
  return best;
}
