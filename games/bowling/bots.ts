import { clamp, type Input, input, mix, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { canPick, find, leader, type Player, pickId, rivals, type State, throwId } from "./sim/index.ts";
import { PINS, RULES } from "./sim/rules.ts";

export interface BotSkill {
  /** Spread of the aim, in units at the pins. */
  sway: number;
  /** Spread of the curve, in units halfway down the lane. It grows with the curve. */
  warp: number;
  /** Share of a bend that the bot answers with its curve. */
  reads: number;
  /** Seconds of thinking. */
  pause: number;
}

export const SKILL: Record<Skill, BotSkill> = {
  easy: { sway: 0.5, warp: 0.38, reads: 0.35, pause: 2.4 },
  normal: { sway: 0.42, warp: 0.32, reads: 0.47, pause: 2.1 },
  hard: { sway: 0.29, warp: 0.22, reads: 0.72, pause: 1.6 },
};

export const bot = (state: Readonly<State>, seat: number, skill: Skill, rng: Rng) =>
  play(state, seat, SKILL[skill], rng);

export function play(state: Readonly<State>, seat: number, skill: BotSkill, rng: Rng): Input {
  const me = find(state, seat);
  if (!me) return NO_INPUT;
  if (canPick(state, me)) return rand(rng) < STEP / 1.2 ? pick(state, seat, rng) : NO_INPUT;
  // Nobody throws in the first moment after the pins are set.
  const full = me.ball === 1 ? RULES.secondClock : state.frame === 0 ? RULES.openingClock : RULES.firstClock;
  if (me.stage !== "aim" || me.clock > full - 1 || rand(rng) > STEP / skill.pause) return NO_INPUT;
  const mood = mix(state.lot, seat, state.frame);
  const { target, bulge } = plan(me, state.phase === "rolloff", mood);
  const wish = me.bend * skill.reads + bulge;
  // A big curve is harder to draw than a small one.
  const swing = wish + wobble(rng) * skill.warp * (0.6 + 1.6 * Math.abs(wish));
  return input({
    actions: [
      {
        type: "flick",
        id: throwId(state, me),
        angle: (target + wobble(rng) * skill.sway) / RULES.aimGain,
        speed: 2 + rand(rng) * 1.6,
        curve: curveFor(swing),
      },
    ],
  });
}

/** The curve of the flick that swings out this far. */
export function curveFor(swing: number): number {
  if (swing === 0) return 0;
  const bent = clamp(Math.abs(swing) / RULES.curveGain, 0, 1);
  return -Math.sign(swing) * (RULES.curveFree + bent * (1 - RULES.curveFree));
}

/** A full rack is hit beside the head pin. Otherwise the ball goes where it meets the most pins. */
function plan(me: Readonly<Player>, lone: boolean, mood: number): { target: number; bulge: number } {
  if (lone) return { target: 0, bulge: 0 };
  const side = mood < 0.5 ? -1 : 1;
  if (me.ball === 0 && me.pins.length === 10) return { target: side * 0.06, bulge: side * 0.25 };
  const wide = PINS.ballRadius + PINS.radius;
  let best = 0;
  let most = -1;
  for (const pin of me.pins) {
    for (const off of [-0.12, 0, 0.12]) {
      const x = pin.x + off;
      const value = me.pins.reduce((sum, q) => sum + Math.max(0, 1 - Math.abs(q.x - x) / (wide * 1.4)), 0);
      if (value > most + 1e-9 || (Math.abs(value - most) <= 1e-9 && side * (x - best) > 0)) {
        most = value;
        best = x;
      }
    }
  }
  return { target: best, bulge: 0 };
}

function pick(state: Readonly<State>, seat: number, rng: Rng): Input {
  const list = rivals(state, seat);
  const top = list.findIndex((p) => p.seat === leader(state));
  const value = top >= 0 && rand(rng) < 0.7 ? top : Math.floor(rand(rng) * list.length);
  return input({ actions: [{ type: "choice", id: pickId(state), value }] });
}

/** Roughly a bell curve with a spread of 1. */
const wobble = (rng: Rng) => (rand(rng) + rand(rng) + rand(rng) - 1.5) * 2;
