import { type Input, input, mix, NO_INPUT, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { crown, discsAt, find, inPlayoff, onWall, type State, throwId, weakest, worth } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/** `sway` is the error in radians, `force` the error in finger speed, `pause` seconds of thinking. */
const SKILL = {
  easy: { sway: 0.25, force: 0.4, pause: 3.2, leads: 0, content: 3 },
  normal: { sway: 0.21, force: 0.33, pause: 2.7, leads: 0.15, content: 3 },
  hard: { sway: 0.13, force: 0.21, pause: 1.8, leads: 0.55, content: 3 },
} as const;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = find(state, seat);
  if (!me || me.flight || me.reload > 0) return NO_INPUT;
  if (state.phase !== "throw" && !(state.phase === "playoff" && inPlayoff(state, me) && me.distance === null))
    return NO_INPUT;
  const { sway, force, pause, leads, content } = SKILL[skill];
  if (rand(rng) > STEP / pause) return NO_INPUT;
  const low = weakest(state, seat);
  // Three good axes are worth keeping. Now and then a bot throws anyway, to knock someone out.
  if (low && worth(state, low) >= content && rand(rng) < 0.85) return NO_INPUT;

  const discs = discsAt(state, state.time + RULES.flightSeconds * leads);
  const mood = mix(state.lot, seat, state.round, state.bell);
  const crowned = crown(state);
  const rivals = state.axes.filter((a) => a.seat !== seat && (a.seat === crowned || worth(state, a) >= 5));
  let spot = { disc: Math.floor(mood * discs.length), u: 0, v: 0 };
  if (state.phase === "throw") {
    const pick = rand(rng);
    if (pick < 0.3) spot = state.knot;
    else if (pick < 0.65 && rivals.length > 0) spot = rivals[Math.floor(rand(rng) * rivals.length)] as typeof spot;
  }
  const goal = onWall(discs[spot.disc] as (typeof discs)[number], spot.u, spot.v);
  return input({
    actions: [
      {
        type: "flick",
        id: throwId(state, me),
        angle: goal.x / RULES.aimGain + wobble(rng) * sway,
        speed: Math.min(10, RULES.middleSpeed * Math.exp(goal.y / RULES.liftGain + wobble(rng) * force)),
        curve: rand(rng) * 0.8 - 0.4,
      },
    ],
  });
}

/** Roughly a bell curve with a spread of 1. */
const wobble = (rng: Rng) => (rand(rng) + rand(rng) + rand(rng) - 1.5) * 2;
