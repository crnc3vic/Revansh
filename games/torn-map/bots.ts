import { type Input, input, mix, type Rng, type Skill, STEP } from "@gamerr/kit";
import { BOT_MARK, type Player, type State } from "./sim/index.ts";
import { beside, DIRS, middle, open, wayTo } from "./sim/maze.ts";

const SKILL = {
  /** `listen`: seconds at a crossing, from and to. `slip`: share of crossings at which the bot turns wrong. */
  easy: { listen: [1.5, 3.8], slip: 0.46, pace: 0.8 },
  normal: { listen: [1.25, 3.4], slip: 0.42, pace: 0.85 },
  hard: { listen: [0.8, 2.4], slip: 0.28, pace: 1 },
} as const;

const still = (): Input => input({ actions: [BOT_MARK] });

/** Knows the way, but walks like somebody who is being told: it stops at crossings and sometimes turns wrong. */
export function bot(state: Readonly<State>, seat: number, skill: Skill, _rng: Rng): Input {
  const i = state.players.findIndex((p) => p.seat === seat);
  const me = state.players[i] as Player;
  if (state.phase !== "play" || me.fallen > 0 || me.through) return still();
  const { maze: m, salt, tick } = state;
  const { listen, slip, pace } = SKILL[skill];
  const goal = me.hasKey ? m.exit : (m.keys[i] as number);
  const go = (x: number, y: number, speed: number): Input => {
    const far = Math.hypot(x - me.x, y - me.y);
    if (far < 0.06) return still();
    const tilt = Math.min(speed, far * 5) / far;
    return input({ x: (x - me.x) * tilt, y: -(y - me.y) * tilt, actions: [BOT_MARK] });
  };
  const here = middle(m, me.cell);
  if (me.cell === goal) return me.brought && !state.doorOpen ? still() : go(here.x, here.y, pace);

  const far = wayTo(m, goal);
  const ways = [0, 1, 2, 3].filter((d) => open(m, me.cell, d));
  const best = ways.reduce((a, b) => {
    const at = (d: number) => {
      const steps = far[beside(m, me.cell, d)] as number;
      return steps < 0 ? Number.POSITIVE_INFINITY : steps;
    };
    return at(b) < at(a) ? b : a;
  });
  const walk = (dir: number): Input => {
    const [dx, dy] = DIRS[dir] as readonly [number, number];
    const side = dx === 0 ? here.x - me.x : here.y - me.y;
    const lean = Math.max(-0.6, Math.min(0.6, side * 3));
    return input({ x: (dx || lean) * pace, y: -(dy || lean) * pace, actions: [BOT_MARK] });
  };
  if (ways.length < 3 && me.cell !== m.homes[i]) return walk(best);

  // A crossing: somebody has to say where to go.
  const mood = (n: number) => mix(salt, seat, me.cell, me.entered, n);
  const since = (tick - me.entered) * STEP;
  const wait = listen[0] + (listen[1] - listen[0]) * mood(1);
  if (since < wait) return go(here.x, here.y, 0.5);
  if (mood(2) < slip) {
    const wrong = ((best + 1 + Math.floor(mood(3) * 3)) % 4) as number;
    const next = beside(m, me.cell, wrong);
    // Against a wall it takes half a second to understand. Known holes are never the wrong turn.
    if (next >= 0 && !m.holes.includes(next) && (ways.includes(wrong) || since < wait + 0.6)) return walk(wrong);
  }
  return walk(best);
}
