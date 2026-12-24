import { clamp, type Input, input, mix, type Rng, rand, type Skill } from "@gamerr/kit";
import { onPath, type Player, type Side, type State, shooterOf } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

interface Level {
  /** Largest error of a flick, in metres at the goal. Half of all flicks stay inside a third of it. */
  aim: number;
  /** How close to the frame this shooter dares to aim, 0 to 1. */
  nerve: number;
  /** Largest error of the moment of a dive, in seconds. */
  timing: number;
  /** Time to see where the ball goes, and act on it. */
  reaction: number;
  /** Chance to notice the emptier side before a kick. */
  reads: number;
  /** How often this keeper waits for the ball and does not guess. */
  waits: number;
}

export const LEVELS: Record<Skill, Level> = {
  easy: { aim: 1.7, nerve: 0.4, timing: 0.42, reaction: 0.5, reads: 0, waits: 0.1 },
  normal: { aim: 1.05, nerve: 0.65, timing: 0.26, reaction: 0.36, reads: 0.35, waits: 0.35 },
  hard: { aim: 0.5, nerve: 1, timing: 0.12, reaction: 0.24, reads: 0.7, waits: 0.75 },
};

const SIDES: Side[] = [-1, 0, 1];
/** Roughly a bell curve from -1 to 1, fixed for its keys. */
const wobble = (...keys: number[]) => mix(...keys, 1) + mix(...keys, 2) - 1;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const level = LEVELS[skill];
  const { mood } = state;
  if (shooterOf(state) === seat) {
    if (state.phase === "tip" && state.t > 0.9 + mix(mood, seat, 3) * 0.9) {
      // Usually a lie about a favourite side, sometimes the truth.
      const plan = favourite(mood, seat);
      const told =
        mix(mood, seat, 4) < 0.33 ? plan : (SIDES.filter((s) => s !== plan)[mix(mood, seat, 5) < 0.5 ? 0 : 1] as Side);
      return input({ actions: [{ type: "choice", id: `tip-${state.kick}`, value: told + 1 }] });
    }
    if (state.phase === "aim" && state.t > 0.9 + mix(mood, seat, 6) * 1.1) {
      const side = mix(mood, seat, 7) < level.reads ? emptiest(state, seat) : favourite(mood, seat);
      const miss = () => (rand(rng) + rand(rng) - 1) * level.aim;
      const x = side * (2.4 + level.nerve * 1.15 + rand(rng) * 0.3) + miss();
      // Low or high, because the middle is where gloves are.
      const y = rand(rng) < 0.5 ? 0.35 : 1.3 + level.nerve * 0.75;
      return input({
        actions: [
          {
            type: "flick",
            id: `kick-${state.kick}`,
            angle: x / RULES.aim,
            speed: speedFor(y + miss() * 0.6),
            curve: (rand(rng) - 0.5) * 1.2,
          },
        ],
      });
    }
    return input({});
  }
  return keeper(state, state.players.find((p) => p.seat === seat) as Player, level);
}

/** The flick that sends the ball to a height. */
const speedFor = (y: number) => {
  const p = Math.max(0, (y - RULES.lowest) / (RULES.highest - RULES.lowest)) ** (1 / 1.2);
  return RULES.softest + p * (RULES.hardest - RULES.softest);
};

const favourite = (mood: number, seat: number): Side => SIDES[Math.floor(mix(mood, seat, 8) * 2.6)] as Side;

function emptiest(state: Readonly<State>, seat: number): Side {
  const middle = state.players.reduce((sum, p) => sum + (p.seat === seat ? 0 : p.x), 0);
  return middle > 0 ? -1 : 1;
}

function keeper(state: Readonly<State>, p: Player, level: Level): Input {
  const { mood, phase, t } = state;
  const { seat } = p;
  if (phase === "tip" || phase === "aim") {
    // Restless steps, so that the shooter has something to read.
    const want = (mix(mood, seat, 10, Math.floor(t / 1.1)) - 0.5) * 2 * RULES.walk;
    return input({ x: clamp((want - p.x) * 2, -0.7, 0.7) });
  }
  if ((phase !== "run" && phase !== "fly") || p.tip === null) return input({});
  const others = SIDES.filter((s) => s !== p.tip);
  const guess = mix(mood, seat, 11) < 0.45 ? p.tip : (others[mix(mood, seat, 12) < 0.5 ? 0 : 1] as Side);
  const height = mix(mood, seat, 13) * 1.6 - 0.8;
  // Nobody likes to stand on somebody else's toes.
  const spread = wobble(mood, seat, 18) * 0.7;
  const waits = mix(mood, seat, 15) < level.waits;
  const leaveAt =
    RULES.runSeconds + (waits ? level.reaction : 0.2) + (wobble(mood, seat, 14) + (waits ? 0.3 : 0)) * level.timing;
  const now = phase === "run" ? t : RULES.runSeconds + t;
  const ready = now >= leaveAt;
  if (phase === "fly" && t > level.reaction && state.shot) {
    // What a person acts on is a little old, and a bent ball fools them.
    const seen = clamp((t - level.reaction * 0.5) / state.shot.seconds, 0.12, 1);
    const ball = onPath(state.shot, seen);
    const x = clamp(ball.x / seen, -4.2, 4.2) + wobble(mood, seat, 16) * level.aim * 0.6;
    const y = RULES.ball + (ball.y - RULES.ball) / seen + wobble(mood, seat, 17) * level.aim * 0.4;
    return input({
      x: clamp((x - p.x) / RULES.dive / 1.3, -1, 1),
      y: clamp((y - 1.3 - 0.4 * (1 - seen)) / 0.95 / 1.3, -1, 1),
      pressedA: ready,
    });
  }
  if (now < 0.5) return input({});
  if (ready && !waits) return input({ x: guess * 0.9, y: guess === 0 ? 0 : height * 0.6, pressedA: true });
  return input({ x: clamp((guess * RULES.walk * (waits ? 0.3 : 0.8) + spread - p.x) * 3, -1, 1) });
}
