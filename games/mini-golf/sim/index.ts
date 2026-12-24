import {
  type Action,
  clamp,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  type Result,
  type Rng,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { nextGoal } from "./guide.ts";
import { HOLES, type Hole, inside, nearest, PLAYOFF, type Spot, sliderAt, spinnerAngle, teeSpot } from "./holes.ts";
import { RULES } from "./rules.ts";

export interface Player {
  seat: number;
  score: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Where the last putt started. A ball in the tea returns here. */
  from: Spot;
  putts: number;
  /** Seconds since the last putt. */
  since: number;
  /** True when a flick would count now. */
  ready: boolean;
  /** Straight up on the phone, in radians from +x towards +z. */
  aim: number;
  /** What the arrow points at. */
  goal: Spot & { cup: boolean };
  /** A flick that came a moment too early. */
  early: { angle: number; speed: number; age: number } | null;
  /** Seconds left in the tea, or under the felt. */
  wet: number;
  under: number;
  pocket: number;
  /** 1 for the first ball in, 0 while it is still out. */
  place: number;
  /** True for the fewest putts, once the hole is over. */
  neat: boolean;
  /** Points from this hole. */
  gained: number;
  /** True once this player has stolen from the leader on this hole. */
  stole: boolean;
  tally: {
    putts: number;
    bumps: number;
    golds: number;
    aces: number;
    splashes: number;
    sinks: number;
    firsts: number;
    steals: number;
  };
}

export type Phase = "intro" | "play" | "settle" | "beat" | "table" | "over";

export interface State {
  rng: Rng;
  phase: Phase;
  /** Seconds left in this phase. */
  clock: number;
  /** Seconds since this hole began. Moves the rulers and spools. */
  time: number;
  order: number[];
  hole: number;
  players: Player[];
  /** Balls in the cup on this hole. */
  home: number;
  gold: boolean;
  /** Seat that led alone when this hole began, or -1. Their ball wears the crown. */
  crown: number;
  /** Seats in the play-off, or null. */
  playoff: number[] | null;
  /** Seat that won the play-off. */
  champion: number;
  full: boolean;
}

export const holeOf = (s: Readonly<State>): Hole => (s.playoff ? PLAYOFF : (HOLES[s.order[s.hole] as number] as Hole));
export const find = (s: Readonly<State>, seat: number) => s.players.find((p) => p.seat === seat);
export const isLast = (s: Readonly<State>) => s.hole === s.order.length - 1;
export const times = (s: Readonly<State>) => (s.full && isLast(s) ? RULES.lastTimes : 1);
export const isPlaying = (s: Readonly<State>, p: Player) => !s.playoff || s.playoff.includes(p.seat);
/** On the felt: not in the cup, the tea or a pocket. */
export const onFelt = (s: Readonly<State>, p: Player) =>
  isPlaying(s, p) && p.place === 0 && p.wet === 0 && p.under === 0;
/** Changes with every putt, so that an old flick never counts twice. */
export const puttId = (s: Readonly<State>, p: Player) => `${s.playoff ? "playoff" : s.hole}-${p.putts}`;

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const full = setup.length === "full";
  const finale = HOLES.length - 1;
  const [opener, spare] = shuffle(rng, [0, 1]) as [number, number];
  const middle = shuffle(
    rng,
    [spare, ...HOLES.keys()].filter((i, k) => k === 0 || (i > 1 && i < finale)),
  );
  const order = full
    ? [opener, ...middle.slice(0, RULES.holes - 2), finale]
    : [opener, ...middle.slice(0, RULES.quickHoles - 1)];
  const state: State = {
    rng,
    phase: "intro",
    clock: 0,
    time: 0,
    order,
    hole: 0,
    players: setup.seats.map(({ id }) => ({
      seat: id,
      score: 0,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      from: { x: 0, z: 0 },
      putts: 0,
      since: 0,
      ready: false,
      aim: 0,
      goal: { x: 0, z: 0, cup: false },
      early: null,
      wet: 0,
      under: 0,
      pocket: 0,
      place: 0,
      neat: false,
      gained: 0,
      stole: false,
      tally: { putts: 0, bumps: 0, golds: 0, aces: 0, splashes: 0, sinks: 0, firsts: 0, steals: 0 },
    })),
    home: 0,
    gold: false,
    crown: -1,
    playoff: null,
    champion: -1,
    full,
  };
  tee(state);
  return state;
}

/** The seat that leads alone, or -1. */
function leader(players: readonly Player[]): number {
  const top = Math.max(...players.map((p) => p.score));
  const best = players.filter((p) => p.score === top);
  return players.length > 1 && best.length === 1 ? (best[0] as Player).seat : -1;
}

/** Puts everyone on the tee. Places are drawn by lot, but the leader stands at the back. */
function tee(state: State): void {
  const hole = holeOf(state);
  state.phase = "intro";
  state.clock = RULES.introSeconds;
  state.time = 0;
  state.home = 0;
  state.gold = hole.gold !== null;
  state.crown = state.playoff ? -1 : leader(state.players);
  const line = shuffle(
    state.rng,
    state.players.filter((p) => isPlaying(state, p)),
  ).sort((a, b) => Number(a.seat === state.crown) - Number(b.seat === state.crown));
  const wide = state.crown < 0 ? 4 : Math.min(4, line.length - 1);
  for (const p of state.players) {
    Object.assign(p, { vx: 0, vz: 0, putts: 0, since: 0, ready: false, early: null, wet: 0, under: 0 });
    Object.assign(p, { place: 0, neat: false, gained: 0, stole: false });
  }
  line.forEach((p, i) => {
    Object.assign(p, teeSpot(hole, i, line.length, wide));
    p.from = { x: p.x, z: p.z };
    point(hole, p);
  });
}

/** Turns the arrow of a ball towards the cup, or towards the next corner on the way. */
function point(hole: Hole, p: Player): void {
  p.goal = nextGoal(hole, p);
  p.aim = Math.atan2(p.goal.z - p.z, p.goal.x - p.x);
}

/** How far the ball leaves the arrow for a flick at this angle. Small slips count less. */
export function turnFor(angle: number): number {
  const a = clamp(angle, -Math.PI / 2, Math.PI / 2);
  return a * (RULES.slip + (1 - RULES.slip) * (Math.abs(a) / (Math.PI / 2)));
}

/** Speed of the ball for a finger speed. */
export function puttSpeed(speed: number): number {
  const middle = Math.sqrt(2 * RULES.felt * RULES.middleRoll);
  return Math.min(RULES.topSpeed, middle * (Math.max(0, speed) / RULES.middleSpeed) ** RULES.speedPower);
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  state.clock -= STEP;
  switch (state.phase) {
    case "intro":
      state.time += STEP;
      if (state.clock > 0) return;
      state.phase = "play";
      state.clock = state.playoff ? RULES.playoffSeconds : RULES.holeSeconds;
      emit({ type: "go" });
      return;
    case "play":
    case "settle":
      play(state, inputs, emit);
      return;
    case "beat":
      state.time += STEP;
      if (state.clock <= 0) next(state, emit);
      return;
    case "table":
      if (state.clock > 0) return;
      if (!isLast(state)) {
        state.hole++;
        tee(state);
      } else decide(state, emit);
      return;
    case "over":
      return;
  }
}

function next(state: State, emit: Emit): void {
  if (state.playoff) {
    finish(state);
    return;
  }
  state.phase = "table";
  state.clock = RULES.tableSeconds;
  emit({ type: "table" });
}

/** After the last hole: the winner, or a play-off for everyone who is tied. */
function decide(state: State, emit: Emit): void {
  const top = Math.max(...state.players.map((p) => p.score));
  const tied = state.players.filter((p) => p.score === top).map((p) => p.seat);
  if (tied.length === 1) {
    finish(state);
    return;
  }
  state.playoff = tied;
  tee(state);
  emit({ type: "playoff" });
}

function finish(state: State): void {
  state.phase = "over";
  state.clock = RULES.endSeconds;
}

function play(state: State, inputs: readonly Input[], emit: Emit): void {
  const hole = holeOf(state);
  state.time += STEP;
  const players = state.players.filter((p) => isPlaying(state, p));
  for (const p of players) {
    p.since += STEP;
    const id = puttId(state, p);
    const flick = inputs[p.seat]?.actions.find(
      (a): a is Extract<Action, { type: "flick" }> => a.type === "flick" && a.id === id,
    );
    if (flick) p.early = { angle: flick.angle, speed: flick.speed, age: 0 };
    if (p.early && p.ready && state.phase === "play") putt(p, p.early, emit);
    else if (p.early) {
      p.early.age += STEP;
      if (p.early.age > RULES.early) p.early = null;
    }
  }
  move(state, hole, players, emit);
  for (const p of players) settle(state, hole, p, emit);
  sink(state, hole, players, emit);

  if (players.every((p) => p.place > 0) || (state.playoff && state.home > 0)) {
    end(state, emit);
    return;
  }
  if (state.phase === "play" && state.clock <= 0) {
    state.phase = "settle";
    state.clock = RULES.settleSeconds;
    for (const p of players) p.ready = false;
    emit({ type: "time" });
  }
  // A ball that already rolls may still drop.
  if (state.phase === "settle") {
    const rolling = players.some((p) => p.place === 0 && (p.under > 0 || p.vx !== 0 || p.vz !== 0));
    if (!rolling || state.clock <= 0) end(state, emit);
  }
}

function putt(p: Player, { angle, speed }: { angle: number; speed: number }, emit: Emit): void {
  const v = puttSpeed(speed);
  const a = p.aim + turnFor(angle);
  p.from = { x: p.x, z: p.z };
  p.vx = Math.cos(a) * v;
  p.vz = Math.sin(a) * v;
  p.putts++;
  p.tally.putts++;
  p.since = 0;
  p.ready = false;
  p.early = null;
  emit({ type: "putt", seat: p.seat, x: p.x, z: p.z, power: v / RULES.topSpeed });
}

/** Moves every ball one step. Two half steps keep fast balls from passing through things. */
function move(state: State, hole: Hole, players: readonly Player[], emit: Emit): void {
  const dt = STEP / 2;
  for (let half = 0; half < 2; half++) {
    const time = state.time - dt * (1 - half);
    const balls = players.filter((p) => onFelt(state, p));
    for (const p of balls) roll(hole, p, dt);
    collide(state, balls, emit);
    for (const p of balls) touch(hole, p, time, emit);
  }
}

function roll(hole: Hole, p: Player, dt: number): void {
  for (const c of hole.creases) {
    if (Math.abs(p.x - c.x) > c.width / 2 || Math.abs(p.z - c.z) > c.depth / 2) continue;
    p.vx += c.push[0] * dt;
    p.vz += c.push[1] * dt;
  }
  for (const zip of hole.zips) {
    const [c, s] = [Math.cos(zip.angle), Math.sin(zip.angle)];
    const along = (p.x - zip.x) * c + (p.z - zip.z) * s;
    const across = (p.z - zip.z) * c - (p.x - zip.x) * s;
    if (Math.abs(along) > zip.length / 2 || Math.abs(across) > RULES.zipHalfWidth) continue;
    if (p.vx * c + p.vz * s < RULES.zipSpeed) {
      p.vx += c * RULES.zipPush * dt;
      p.vz += s * RULES.zipPush * dt;
    }
  }
  const { x, z } = hole.cup;
  const d = Math.hypot(x - p.x, z - p.z);
  const speed = Math.hypot(p.vx, p.vz);
  const pulled = d < RULES.cupPull && speed < 6;
  if (pulled && d > 0.01) {
    p.vx += ((x - p.x) / d) * 14 * dt;
    p.vz += ((z - p.z) / d) * 14 * dt;
  }
  const v = Math.hypot(p.vx, p.vz);
  const soft = hole.wool.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < w.r);
  const slower = Math.max(0, v - (soft ? RULES.wool : RULES.felt) * dt);
  if (slower === 0) p.vx = p.vz = 0;
  else {
    p.vx *= slower / v;
    p.vz *= slower / v;
  }
  if (slower === 0) return;
  const [bx, bz] = [p.x, p.z];
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  if (!inside(hole.outline, p.x, p.z)) {
    // Squeezed through a wall by something that moves. Step back onto the felt.
    p.x = bx;
    p.z = bz;
    p.vx *= -0.5;
    p.vz *= -0.5;
    if (!inside(hole.outline, bx, bz)) Object.assign(p, p.from);
  }
}

/** All hits are worked out from the same moment, so the order of the list does not matter. */
function collide(state: State, balls: readonly Player[], emit: Emit): void {
  const change = balls.map(() => ({ x: 0, z: 0, vx: 0, vz: 0 }));
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const [a, b] = [balls[i] as Player, balls[j] as Player];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d >= RULES.ball * 2 || d === 0) continue;
      const [nx, nz] = [(b.x - a.x) / d, (b.z - a.z) / d];
      const [ca, cb] = [change[i] as (typeof change)[0], change[j] as (typeof change)[0]];
      const apart = RULES.ball - d / 2;
      ca.x -= nx * apart;
      ca.z -= nz * apart;
      cb.x += nx * apart;
      cb.z += nz * apart;
      const [va, vb] = [a.vx * nx + a.vz * nz, b.vx * nx + b.vz * nz];
      if (va <= vb) continue;
      const push = ((va - vb) * (1 + RULES.ballBounce)) / 2;
      ca.vx -= nx * push;
      ca.vz -= nz * push;
      cb.vx += nx * push;
      cb.vz += nz * push;
      if (va - vb < 1.5) continue;
      // Whoever came in faster did the bumping.
      const [by, hit] = va > -vb ? [a, b] : [b, a];
      by.tally.bumps++;
      emit({
        type: "clack",
        seat: by.seat,
        x: (a.x + b.x) / 2,
        z: (a.z + b.z) / 2,
        power: Math.min(1, (va - vb) / 18),
        buzz: [a.seat, b.seat],
      });
      if (hit.seat === state.crown && by.putts > 0 && !by.stole && va - vb >= RULES.stealSpeed)
        steal(state, by, hit, emit);
    }
  }
  balls.forEach((p, i) => {
    const c = change[i] as (typeof change)[0];
    p.x += c.x;
    p.z += c.z;
    p.vx += c.vx;
    p.vz += c.vz;
  });
}

/** Walls, buttons, turning rulers and sliding spools. */
function touch(hole: Hole, p: Player, time: number, emit: Emit): void {
  for (const [ax, az, bx, bz] of hole.walls) {
    // Most walls are far away. This cheap test keeps the match fast.
    if (p.x < Math.min(ax, bx) - 1 || p.x > Math.max(ax, bx) + 1) continue;
    if (p.z < Math.min(az, bz) - 1 || p.z > Math.max(az, bz) + 1) continue;
    const at = nearest(p.x, p.z, ax, az, bx, bz);
    const hit = bounce(p, at, RULES.ball, 0, 0, RULES.wallBounce);
    if (hit > 2) emit({ type: "wall", x: at.x, z: at.z, power: Math.min(1, hit / 20) });
  }
  for (const b of hole.buttons) {
    const hit = bounce(p, b, RULES.ball + b.r, 0, 0, 0.9, RULES.buttonKick);
    if (hit > 0.5) emit({ type: "button", x: b.x, z: b.z, power: Math.min(1, hit / 15) });
  }
  for (const s of hole.spinners) {
    const angle = spinnerAngle(s, time);
    const [ux, uz] = [Math.cos(angle) * s.half, Math.sin(angle) * s.half];
    const at = nearest(p.x, p.z, s.x - ux, s.z - uz, s.x + ux, s.z + uz);
    const gap = RULES.ball + RULES.spinnerHalfWidth;
    const hit = bounce(p, at, gap, -(at.z - s.z) * s.speed, (at.x - s.x) * s.speed, RULES.wallBounce);
    if (hit > 1.5) emit({ type: "wood", x: at.x, z: at.z, power: Math.min(1, hit / 15) });
  }
  for (const s of hole.sliders) {
    const at = sliderAt(s, time);
    const hit = bounce(p, at, RULES.ball + s.r, at.vx, at.vz, RULES.wallBounce);
    if (hit > 1.5) emit({ type: "wood", x: at.x, z: at.z, power: Math.min(1, hit / 15) });
  }
}

/** Throws a ball back from a point that may move. Returns how hard they met, or 0. */
function bounce(p: Player, at: Spot, gap: number, wx: number, wz: number, spring: number, kick = 0): number {
  const [dx, dz] = [p.x - at.x, p.z - at.z];
  const d = Math.hypot(dx, dz);
  if (d >= gap || d === 0) return 0;
  const [nx, nz] = [dx / d, dz / d];
  p.x = at.x + nx * gap;
  p.z = at.z + nz * gap;
  const closing = -((p.vx - wx) * nx + (p.vz - wz) * nz);
  if (closing <= 0) return 0;
  const push = closing + Math.max(closing * spring, closing > 0.5 ? kick : 0);
  p.vx += nx * push;
  p.vz += nz * push;
  return closing;
}

/** Tea, pockets, the golden button, and whether the ball may be hit again. */
function settle(state: State, hole: Hole, p: Player, emit: Emit): void {
  if (p.place > 0) return;
  if (p.wet > 0) {
    p.wet = Math.max(0, p.wet - STEP);
    if (p.wet > 0) return;
    Object.assign(p, p.from);
    emit({ type: "back", seat: p.seat, x: p.x, z: p.z });
  }
  if (p.under > 0) {
    p.under = Math.max(0, p.under - STEP);
    if (p.under > 0) return;
    const { to } = hole.pockets[p.pocket] as Hole["pockets"][number];
    Object.assign(p, { x: to.x, z: to.z });
    p.vx = Math.cos(to.angle) * RULES.pocketSpeed;
    p.vz = Math.sin(to.angle) * RULES.pocketSpeed;
    emit({ type: "pocketOut", seat: p.seat, x: p.x, z: p.z });
  }
  if (hole.tea.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r)) {
    p.wet = RULES.teaSeconds;
    p.tally.splashes++;
    emit({ type: "splash", seat: p.seat, x: p.x, z: p.z, power: 0.6, buzz: [p.seat] });
  }
  hole.pockets.forEach(({ from }, i) => {
    if (p.wet > 0 || Math.hypot(from.x - p.x, from.z - p.z) > RULES.pocketRadius) return;
    p.under = RULES.pocketSeconds;
    p.pocket = i;
    emit({ type: "pocketIn", seat: p.seat, x: from.x, z: from.z });
  });
  if (p.wet > 0 || p.under > 0) {
    p.vx = p.vz = 0;
    p.ready = false;
    return;
  }
  const speed = Math.hypot(p.vx, p.vz);
  const was = p.ready;
  p.ready =
    state.phase === "play" && (speed < RULES.readySpeed || (p.since > RULES.patience && speed < RULES.slowSpeed));
  // The arrow follows the ball until it lies still.
  if (!p.ready || (was && speed === 0)) return;
  // Something that moves may have pushed a resting ball through a wall.
  if (!inside(hole.outline, p.x, p.z)) Object.assign(p, p.from);
  point(hole, p);
}

/** The golden button and the cup. When two balls get there in the same step, the nearer one is first. */
function sink(state: State, hole: Hole, players: readonly Player[], emit: Emit): void {
  const closest = (spot: Spot, reach: number) =>
    players
      .filter((p) => onFelt(state, p))
      .map((p) => ({ p, d: Math.hypot(p.x - spot.x, p.z - spot.z) }))
      .filter(({ d }) => d < reach)
      .sort((a, b) => a.d - b.d)
      .map(({ p }) => p);
  if (state.gold && hole.gold) {
    const [lucky] = closest(hole.gold, RULES.goldRadius + RULES.ball);
    if (lucky) {
      state.gold = false;
      lucky.tally.golds++;
      pay(state, lucky, RULES.gold);
      emit({
        type: "gold",
        seat: lucky.seat,
        ...hole.gold,
        text: `+${RULES.gold * times(state)}`,
        buzz: [lucky.seat],
      });
    }
  }
  for (const p of closest(hole.cup, RULES.cup)) {
    if (Math.hypot(p.vx, p.vz) > RULES.cupSpeed) {
      emit({ type: "lip", seat: p.seat, ...hole.cup });
      continue;
    }
    p.vx = p.vz = 0;
    p.ready = false;
    p.place = ++state.home;
    p.tally.sinks++;
    if (p.place === 1) p.tally.firsts++;
    if (state.playoff) {
      if (p.place === 1) state.champion = p.seat;
      emit({ type: "in", seat: p.seat, ...hole.cup, power: 1, text: "", buzz: [p.seat] });
      continue;
    }
    const ace = p.putts === 1;
    if (ace) p.tally.aces++;
    const points = (RULES.points[Math.min(p.place, RULES.points.length) - 1] as number) + (ace ? RULES.ace : 0);
    pay(state, p, points);
    emit({
      type: ace ? "ace" : "in",
      seat: p.seat,
      ...hole.cup,
      power: p.place === 1 ? 1 : 0.5,
      text: `+${points * times(state)}`,
      buzz: [p.seat],
    });
    if (p.place === 1 && state.phase === "play" && players.length > 1 && state.clock > RULES.closingSeconds) {
      state.clock = RULES.closingSeconds;
      emit({ type: "closing" });
    }
  }
}

function steal(state: State, by: Player, from: Player, emit: Emit): void {
  const points = Math.min(from.score, RULES.steal * times(state));
  by.stole = true;
  if (points === 0) return;
  by.tally.steals++;
  from.score -= points;
  by.score += points;
  emit({ type: "steal", seat: by.seat, x: from.x, z: from.z, text: `+${points}`, buzz: [by.seat, from.seat] });
}

function pay(state: State, p: Player, points: number): void {
  p.gained += points * times(state);
  p.score += points * times(state);
}

function end(state: State, emit: Emit): void {
  if (state.playoff && state.home === 0) {
    // Nobody got in. The nearest ball wins, and equal distances go by the lot of the tee.
    const { cup } = PLAYOFF;
    const far = (p: Player) => Math.hypot(p.x - cup.x, p.z - cup.z);
    const tied = state.players.filter((p) => isPlaying(state, p));
    const best = Math.min(...tied.map(far));
    state.champion = (
      shuffle(
        state.rng,
        tied.filter((p) => far(p) === best),
      )[0] as Player
    ).seat;
  }
  const home = state.players.filter((p) => p.place > 0);
  if (!state.playoff && state.players.length > 1) {
    const fewest = Math.min(...home.map((p) => p.putts));
    for (const p of home) {
      if (p.putts > fewest) continue;
      p.neat = true;
      pay(state, p, RULES.fewest);
    }
    if (home.length > 0) emit({ type: "fewest", buzz: home.filter((p) => p.neat).map((p) => p.seat) });
  }
  for (const p of state.players) {
    p.ready = false;
    p.vx = p.vz = 0;
  }
  state.phase = "beat";
  state.clock = RULES.beatSeconds;
  emit({ type: "end" });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.clock > 0) return null;
  const tally = (seat: number) => (find(state, seat) as Player).tally;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "holeInOne", value: (s) => tally(s).aces },
      { id: "firstIn", value: (s) => tally(s).firsts },
      { id: "crownRobber", value: (s) => tally(s).steals },
      { id: "goldDigger", value: (s) => tally(s).golds },
      { id: "teaBather", value: (s) => tally(s).splashes },
      { id: "bumperBall", value: (s) => tally(s).bumps },
      { id: "steadyHand", value: (s) => tally(s).sinks / Math.max(1, tally(s).putts) },
      { id: "busyPutter", value: (s) => tally(s).putts },
    ],
    "goodSport",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: (p.seat === state.champion ? 1000 : 0) + p.tally.firsts,
      award: awards.get(p.seat) as string,
    })),
  );
}
