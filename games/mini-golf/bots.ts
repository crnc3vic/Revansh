import { angleTo, type Input, input, mix, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { isClear } from "./sim/guide.ts";
import type { Spot } from "./sim/holes.ts";
import { find, holeOf, onFelt, puttId, type State } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/** `sway` is the error of the thumb in radians, `force` the error in finger speed, `pause` seconds of thinking. */
const SKILL = {
  easy: { sway: 0.17, force: 0.28, pause: 1.6, gold: 0.35, chase: 0.2 },
  normal: { sway: 0.1, force: 0.17, pause: 0.9, gold: 0.5, chase: 0.35 },
  hard: { sway: 0.055, force: 0.09, pause: 0.45, gold: 0.6, chase: 0.4 },
} as const;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = find(state, seat);
  if (!me?.ready || state.phase !== "play" || !onFelt(state, me)) return NO_INPUT;
  const { pause } = SKILL[skill];
  // In a hurry everyone thinks less.
  if (rand(rng) > STEP / (state.home > 0 ? pause * 0.6 : pause)) return NO_INPUT;
  return shoot(state, seat, SKILL[skill], rng);
}

/** One flick with the given errors. */
export function shoot(
  state: Readonly<State>,
  seat: number,
  { sway, force, gold, chase }: { sway: number; force: number; gold: number; chase: number },
  rng: Rng,
): Input {
  const me = find(state, seat);
  if (!me) return NO_INPUT;
  const hole = holeOf(state);
  const far = (s: Spot) => Math.hypot(s.x - me.x, s.z - me.z);
  let goal: Spot = me.goal;
  // A bit more than the way to the cup, because a ball that is too short never drops.
  let roll = far(goal) + (me.goal.cup ? 1.5 : 0.5);
  const mood = mix(state.rng.s, seat, state.hole);
  const options = [
    ...(state.gold && hole.gold && state.home === 0 && mood < gold ? [hole.gold] : []),
    ...(mood > 0.55 ? hole.pockets.map((p) => p.from) : []),
  ].filter((spot) => far(spot) < 24 && isClear(hole, me, spot) && Math.abs(turnTo(me.aim, me, spot)) < 1.4);
  const crown = state.players.find((p) => p.seat === state.crown && p !== me && onFelt(state, p));
  const near =
    crown && !me.stole && far(crown) < 12 && isClear(hole, me, crown) && Math.abs(turnTo(me.aim, me, crown)) < 1.4;
  if (crown && near && far(me.goal) > 5 && rand(rng) < chase) {
    goal = crown;
    roll = far(goal) + 6;
  } else if (options[0]) {
    goal = options[0];
    roll = far(goal) + 0.5;
  }
  let turn = turnTo(me.aim, me, goal);
  for (const c of hole.creases) {
    // Aim up the slope by about as much as the ball will drift on the way.
    const middle = { x: (me.x + goal.x) / 2, z: (me.z + goal.z) / 2 };
    if (Math.abs(middle.x - c.x) > c.width / 2) continue;
    const seconds = Math.sqrt((2 * roll) / RULES.felt) * 0.7;
    const drift = 0.3 * c.push[1] * seconds ** 2;
    turn = turnTo(me.aim, me, { x: goal.x, z: goal.z - drift });
  }
  return input({
    actions: [
      {
        type: "flick",
        id: puttId(state, me),
        angle: flickFor(turn) + wobble(rng) * sway,
        speed: Math.min(10, speedFor(roll) * Math.exp(wobble(rng) * force)),
        curve: 0,
      },
    ],
  });
}

const turnTo = (aim: number, from: Spot, to: Spot) => angleTo(aim, Math.atan2(to.z - from.z, to.x - from.x));

/** The flick that turns the ball this far from the arrow. The reverse of `turnFor`. */
export function flickFor(turn: number): number {
  const curve = (1 - RULES.slip) / (Math.PI / 2);
  const size = (Math.sqrt(RULES.slip ** 2 + 4 * curve * Math.abs(turn)) - RULES.slip) / (2 * curve);
  return Math.sign(turn) * size;
}

/** The finger speed that rolls a ball this far on flat felt. */
export const speedFor = (roll: number) => RULES.middleSpeed * (roll / RULES.middleRoll) ** (0.5 / RULES.speedPower);

/** Roughly a bell curve with a spread of 1. */
const wobble = (rng: Rng) => (rand(rng) + rand(rng) + rand(rng) - 1.5) * 2;
