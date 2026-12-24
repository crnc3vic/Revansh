import {
  clamp,
  createRng,
  damp,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Result,
  type Rng,
  randRange,
  rank,
  STEP,
} from "@gamerr/kit";

/** Every number that affects play lives here. */
export const RULES = {
  width: 32,
  height: 18,
  seconds: 60,
  quickSeconds: 30,
  coins: 6,
  speed: 11,
  radius: 0.8,
  dashSpeed: 26,
  dashEvery: 1.2,
};

export interface Player {
  seat: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds until the next dash. */
  wait: number;
  score: number;
  /** Time of the last coin. Decides a tie: whoever got there first wins. */
  lastCoin: number;
  dashes: number;
}

export interface State {
  rng: Rng;
  clock: number;
  players: Player[];
  coins: { x: number; y: number }[];
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const players = setup.seats.map(({ id }, i): Player => {
    // Everyone starts at the same distance from the middle.
    const a = (i / setup.seats.length) * Math.PI * 2 + randRange(rng, 0, 1);
    return {
      seat: id,
      x: Math.cos(a) * 7,
      y: Math.sin(a) * 7,
      vx: 0,
      vy: 0,
      wait: 0,
      score: 0,
      lastCoin: 0,
      dashes: 0,
    };
  });
  const state: State = {
    rng,
    clock: setup.length === "quick" ? RULES.quickSeconds : RULES.seconds,
    players,
    coins: [],
  };
  while (state.coins.length < RULES.coins) state.coins.push(place(state));
  return state;
}

const place = ({ rng }: State) => ({
  x: randRange(rng, 1 - RULES.width / 2, RULES.width / 2 - 1),
  y: randRange(rng, 1 - RULES.height / 2, RULES.height / 2 - 1),
});

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.clock -= STEP;
  for (const p of state.players) {
    const input = inputs[p.seat] ?? NO_INPUT;
    p.wait = Math.max(0, p.wait - STEP);
    p.vx += (input.x * RULES.speed - p.vx) * damp(9, STEP);
    p.vy += (input.y * RULES.speed - p.vy) * damp(9, STEP);
    const push = Math.hypot(input.x, input.y);
    if (input.pressedA && p.wait === 0 && push > 0.2) {
      p.vx = (input.x / push) * RULES.dashSpeed;
      p.vy = (input.y / push) * RULES.dashSpeed;
      p.wait = RULES.dashEvery;
      p.dashes++;
      emit({ type: "dash", seat: p.seat, x: p.x, y: p.y });
    }
    p.x = clamp(p.x + p.vx * STEP, -RULES.width / 2, RULES.width / 2);
    p.y = clamp(p.y + p.vy * STEP, -RULES.height / 2, RULES.height / 2);
  }
  state.coins.forEach((coin, i) => {
    // The nearest player gets the coin. Taking the first one in the list would favour low seats.
    let best: Player | null = null;
    let nearest = RULES.radius + 0.5;
    for (const p of state.players) {
      const d = Math.hypot(p.x - coin.x, p.y - coin.y);
      if (d < nearest) {
        nearest = d;
        best = p;
      }
    }
    if (!best) return;
    best.score++;
    best.lastCoin = state.clock;
    emit({ type: "coin", seat: best.seat, x: coin.x, y: coin.y, buzz: [best.seat] });
    state.coins[i] = place(state);
  });
}

export function result(state: Readonly<State>): Result | null {
  if (state.clock > 0) return null;
  const find = (seat: number) => state.players.find((p) => p.seat === seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "quickestFeet", value: (s) => find(s).dashes },
      { id: "coinMagnet", value: (s) => find(s).score },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.lastCoin,
      award: awards.get(p.seat) as string,
    })),
  );
}
