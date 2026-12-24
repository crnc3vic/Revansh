import {
  clamp,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Outcome,
  type Result,
  type Rng,
  rand,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { pullOn, pullRopes } from "./rope.ts";
import { RULES } from "./rules.ts";
import { type Mountain, mountainOf, type Pass, type Plank, SECTIONS, shift, wheelX } from "./sections.ts";

export interface Goat {
  seat: number;
  x: number;
  /** Hooves. */
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  /** Index into the planks, -1 for rock, or null in the air. */
  on: number | null;
  /** Digs in on the ground, or clings to a cliff. */
  holding: boolean;
  hanging: boolean;
  /** Side on which a cliff touches, or 0. */
  wall: -1 | 0 | 1;
  /** Seconds since the hooves left the ground, and since Jump was pressed. */
  air: number;
  pressed: number;
  rising: boolean;
  kickWait: number;
  cling: number;
  /** Seconds left. */
  dizzy: number;
  safe: number;
  /** When this goat lost its footing or was hit, or null when it is fine. */
  slipped: number | null;
  /** Height of the last footing. */
  stoodAt: number;
  /** Last stop of the route it stood on. */
  stop: number;
  /** Speed at which it makes room for others. */
  shuffle: number;
  /** Seconds without any input. */
  idle: number;
  stats: { bells: number; woken: number; hauled: number; kicks: number; dizzy: number; blamed: number; jumps: number };
}

export interface Rope {
  rest: number;
  stretch: number;
  /** Direction of the pull at each end. */
  sideA: number;
  upA: number;
  sideB: number;
  upB: number;
}

export interface State {
  rng: Rng;
  sections: string[];
  /** Seconds since the start, for everything that moves by itself. */
  time: number;
  /** Seconds until the last cable car leaves. */
  clock: number;
  total: number;
  phase: "climb" | "fallen" | "won" | "lost";
  /** Seconds left in the phases other than "climb". */
  pause: number;
  over: boolean;
  /** In their order on the rope. */
  goats: Goat[];
  ropes: Rope[];
  flag: number;
  falls: number;
  eagles: number;
  /** For each plank: seconds since someone stepped on it, or 0. */
  loose: number[];
  bells: boolean[];
  /** Seconds since anyone had footing. */
  lost: number;
  /** Seat of the goat with the cowbell, or -1. */
  blame: number;
}

export const mountain = (s: Readonly<State>): Mountain => mountainOf(s.sections);

export function drawSections(rng: Rng, count: number): string[] {
  // Easy ones first. A short climb gets one of each level.
  const each = count / 3;
  return ([1, 2, 3] as const).flatMap((level) => {
    const pool = shuffle(
      rng,
      SECTIONS.filter((s) => s.level === level),
    );
    return pool.slice(0, each).map((s) => s.id);
  });
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const quick = setup.length === "quick";
  const sections = drawSections(rng, quick ? RULES.quickSections : RULES.sections);
  const total = quick
    ? RULES.quickSeconds + RULES.quickSecondsPerGoat * setup.seats.length
    : RULES.seconds + RULES.secondsPerGoat * setup.seats.length;
  const goats = shuffle(rng, setup.seats).map(
    ({ id }): Goat => ({
      seat: id,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      face: 1,
      on: -1,
      holding: false,
      hanging: false,
      wall: 0,
      air: 0,
      pressed: 9,
      rising: false,
      kickWait: 0,
      cling: 0,
      dizzy: 0,
      safe: 0,
      slipped: null,
      stoodAt: 0,
      stop: 0,
      shuffle: 0,
      idle: 0,
      stats: { bells: 0, woken: 0, hauled: 0, kicks: 0, dizzy: 0, blamed: 0, jumps: 0 },
    }),
  );
  const m = mountainOf(sections);
  const state: State = {
    rng,
    sections,
    time: rand(rng) * 60,
    clock: total,
    total,
    phase: "climb",
    pause: 0,
    over: false,
    goats,
    ropes: goats.slice(1).map(() => ({ rest: RULES.rope, stretch: -9, sideA: 0, upA: 0, sideB: 0, upB: 0 })),
    flag: 0,
    falls: 0,
    eagles: 0,
    loose: m.planks.map(() => 0),
    bells: m.bells.map(() => false),
    lost: 0,
    blame: -1,
  };
  gather(state);
  return state;
}

/** Puts the herd at its flag, with the front of the rope to the right. */
function gather(state: State): void {
  const m = mountain(state);
  const flag = m.flags[state.flag] as Mountain["flags"][0];
  const stop = m.route.findIndex((s) => s.plank < 0 && flag.x >= s.x0 && flag.x <= s.x1);
  const { goats } = state;
  goats.forEach((g, i) => {
    Object.assign(g, {
      x: flag.x + 2.2 - i * 0.85,
      y: flag.y,
      vx: 0,
      vy: 0,
      face: 1,
      on: -1,
      holding: false,
      hanging: false,
      wall: 0,
      air: 0,
      pressed: 9,
      rising: false,
      kickWait: 0,
      cling: RULES.clingSeconds,
      dizzy: 0,
      safe: 0,
      slipped: null,
      stoodAt: flag.y,
      stop,
    });
  });
  for (const r of state.ropes) Object.assign(r, { rest: RULES.rope, stretch: -9 });
  state.loose.fill(0);
  state.lost = 0;
}

export const calm = (p: Readonly<Pass>, time: number): number => (time + p.phase * RULES.windEvery) % RULES.windEvery;

/** 0 when still, below 1 as a warning, 1 while it blows. */
export function wind(p: Readonly<Pass>, time: number): number {
  const at = calm(p, time) - (RULES.windEvery - RULES.windSeconds - RULES.windWarning);
  if (at < 0) return 0;
  return at < RULES.windWarning ? (at / RULES.windWarning) * 0.9 : 1;
}

/** A bigger herd needs more time to get across. */
export const holdsFor = (state: Readonly<State>): number =>
  RULES.crumbleAfter + RULES.crumblePerGoat * state.goats.length;

export const fallenPlank = (state: Readonly<State>, i: number): boolean => (state.loose[i] as number) > holdsFor(state);

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.over) return;
  const m = mountain(state);
  if (state.phase !== "climb") {
    state.pause -= STEP;
    if (state.phase === "won") {
      state.time += STEP;
      move(state, m, [], emit);
    }
    if (state.pause > 0) return;
    if (state.phase !== "fallen") {
      state.over = true;
      return;
    }
    if (state.falls >= RULES.fallsBeforeEagle) {
      state.flag++;
      state.falls = 0;
      state.eagles++;
      gather(state);
      const g = state.goats[0] as Goat;
      emit({ type: "eagle", x: g.x, y: g.y });
    } else {
      gather(state);
      emit({ type: "again" });
    }
    state.phase = "climb";
    return;
  }

  state.time += STEP;
  state.clock = Math.max(0, state.clock - STEP);
  crumble(state, emit);
  blowWarnings(state, m, emit);
  move(state, m, inputs, emit);
  meetDangers(state, m, emit);
  wake(state, emit);
  takeBells(state, m, emit);
  raiseFlag(state, m, emit);

  if (state.goats.every((g) => g.x > goal(m) && g.on === -1)) {
    state.phase = "won";
    state.pause = RULES.endPause;
    emit({ type: "won", x: goal(m), buzz: state.goats.map((g) => g.seat) });
    return;
  }
  if (state.clock <= 0) {
    state.phase = "lost";
    state.pause = RULES.endPause;
    emit({ type: "lost", buzz: state.goats.map((g) => g.seat) });
    return;
  }
  checkFall(state, m, emit);
}

/** Everyone has to be past this to leave. */
export const goal = (m: Readonly<Mountain>): number => m.end - 14;

function crumble(state: State, emit: Emit): void {
  const m = mountain(state);
  const holds = holdsFor(state);
  for (let i = 0; i < state.loose.length; i++) {
    const before = state.loose[i] as number;
    if (before === 0) continue;
    const now = before + STEP;
    state.loose[i] = now > holds + RULES.crumbleBack ? 0 : now;
    if (before <= holds && now > holds) {
      const p = m.planks[i] as Plank;
      emit({ type: "crumble", x: (p.x0 + p.x1) / 2, y: p.y });
    }
  }
}

function blowWarnings(state: State, m: Mountain, emit: Emit): void {
  for (const p of m.passes) {
    if (!state.goats.some((g) => g.x > p.x0 - 3 && g.x < p.x1)) continue;
    const before = wind(p, state.time - STEP);
    const now = wind(p, state.time);
    if (before === 0 && now > 0) emit({ type: "windWarning", x: p.x1, y: state.goats[0]?.y ?? 0 });
    if (before < 1 && now === 1) emit({ type: "wind", x: p.x1, y: state.goats[0]?.y ?? 0 });
  }
}

function move(state: State, m: Mountain, inputs: readonly Input[], emit: Emit): void {
  const { goats } = state;
  const stretched = state.ropes.map((r) => r.stretch);
  for (const g of goats) prepare(state, g, inputs[g.seat] ?? NO_INPUT, emit);
  goats.forEach((g, i) => {
    kick(state, g, i, emit);
  });
  pullRopes(state, m);
  state.ropes.forEach((r, i) => {
    const before = stretched[i] as number;
    if (before < 0.12 && r.stretch >= 0.12) {
      const a = goats[i] as Goat;
      const b = goats[i + 1] as Goat;
      const speed = Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy);
      if (speed > 4) emit({ type: "twang", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: clamp(speed / 18, 0.2, 1) });
    }
  });
  for (const g of goats) walk(state, m, g, inputs[g.seat] ?? NO_INPUT);
  makeRoom(state);
  for (const g of goats) travel(state, m, g, emit);
}

/** Goats in one spot shuffle apart, but never off an edge. */
function makeRoom({ goats }: State): void {
  const shuffles = goats.map((g, i) => {
    if (g.on === null || g.holding || g.dizzy > 0) return 0;
    let push = 0;
    goats.forEach((other, k) => {
      if (k === i || other.on !== g.on || Math.abs(other.y - g.y) > 0.3) return;
      const dx = g.x - other.x;
      // The front of the rope goes ahead when two stand on exactly the same spot.
      if (Math.abs(dx) < RULES.elbowRoom) push += Math.sign(dx || k - i) * (1 - Math.abs(dx) / RULES.elbowRoom);
    });
    return clamp(push, -1, 1) * RULES.shuffle;
  });
  goats.forEach((g, i) => {
    g.shuffle = shuffles[i] as number;
  });
}

/** Timers, jumping, holding and gravity. */
function prepare(state: State, g: Goat, input: Input, emit: Emit): void {
  const quiet = input.x === 0 && !input.a && !input.b;
  g.idle = quiet ? g.idle + STEP : 0;
  g.kickWait = Math.max(0, g.kickWait - STEP);
  g.safe = Math.max(0, g.safe - STEP);
  g.pressed = input.pressedA ? 0 : g.pressed + STEP;
  const awake = g.dizzy <= 0;

  const wasHolding = g.holding;
  const clings = g.on === null && g.wall !== 0 && g.cling > 0 && g.vy < 6;
  const i = state.goats.indexOf(g);
  const torn = Math.max(state.ropes[i - 1]?.stretch ?? 0, state.ropes[i]?.stretch ?? 0) > RULES.tearLoose;
  g.holding = awake && input.b && !torn && (g.on !== null || clings);
  if (g.holding) {
    g.vx = 0;
    g.vy = 0;
    if (g.on === null) g.cling -= STEP;
    if (!wasHolding) emit({ type: "hold", seat: g.seat, x: g.x, y: g.y });
  }

  const footing = g.on !== null || g.air < RULES.coyote || (g.holding && g.on === null);
  if (awake && g.pressed < RULES.buffer && footing && !g.rising) {
    g.vy = RULES.jump;
    g.on = null;
    g.holding = false;
    g.air = RULES.coyote;
    g.pressed = 9;
    g.rising = true;
    // Whoever jumps on purpose has not slipped.
    g.stats.jumps++;
    emit({ type: "jump", seat: g.seat, x: g.x, y: g.y });
  }
  if (g.rising && (!input.a || g.vy <= 0)) {
    if (g.vy > 0) g.vy *= RULES.jumpCut;
    g.rising = false;
  }
  if (g.on === null) {
    g.air += STEP;
    if (!g.holding) g.vy = Math.max(-RULES.fallSpeed, g.vy - RULES.gravity * STEP);
    if (g.slipped === null && g.y < g.stoodAt - 1.6 && g.vy < 0) g.slipped = state.time;
  } else {
    g.vy = Math.min(0, g.vy);
  }
}

/** A dangling goat throws itself up along the rope. */
function kick(state: State, g: Goat, i: number, emit: Emit): void {
  if (!g.hanging || g.dizzy > 0 || g.kickWait > 0 || g.pressed >= RULES.buffer) return;
  const pull = pullOn(state, i);
  if (!pull) return;
  g.pressed = 9;
  g.kickWait = RULES.kickEvery;
  g.vy = Math.max(0, g.vy) + RULES.kick * Math.max(0.6, pull.y);
  g.vx += pull.x * 3;
  // Every kick wins a bit of rope. It stays won until the goat stands again.
  const before = state.ropes[i - 1];
  const after = state.ropes[i];
  const rope = before && (!after || before.upB >= after.upA) ? before : after;
  if (rope) rope.rest = Math.max(RULES.shortRope, rope.rest - RULES.kickGain);
  g.stats.kicks++;
  emit({ type: "kick", seat: g.seat, x: g.x, y: g.y });
}

/** Legs against the ground, or a little steering in the air. Comes after the ropes, so that hooves can resist. */
function walk(state: State, m: Mountain, g: Goat, input: Input): void {
  if (g.holding) return;
  const awake = g.dizzy <= 0;
  const wish = awake ? clamp(input.x, -1, 1) : 0;
  if (Math.abs(wish) > 0.15) g.face = wish > 0 ? 1 : -1;
  const target = wish * RULES.run;
  const pulled = pullOn(state, state.goats.indexOf(g)) !== null;
  let power: number;
  if (g.on !== null) {
    power = wish !== 0 ? RULES.acceleration : !awake ? RULES.dizzyGrip : pulled ? RULES.grip : RULES.acceleration;
  } else {
    power = wish === 0 ? 0 : g.hanging ? RULES.swingAcceleration : RULES.airAcceleration;
    // In the air a goat can add speed up to its run, and keeps what a rope or a swing gave it.
    if (Math.abs(g.vx) > RULES.run && Math.sign(g.vx) === Math.sign(target)) power = 0;
  }
  const most = power * STEP;
  g.vx += clamp(target - g.vx, -most, most);

  for (const p of m.passes) {
    if (g.x < p.x0 || g.x > p.x1 || wind(p, state.time) < 1) continue;
    if (g.on !== null) {
      // Walking against it gets nowhere, standing slides back.
      g.vx = Math.max(-RULES.run * 0.75, g.vx - RULES.windPush * STEP);
    } else g.vx -= RULES.windAirPush * STEP;
  }
}

/** Moves one goat through rock and planks. */
function travel(state: State, m: Mountain, g: Goat, emit: Emit): void {
  const { halfWidth: w } = RULES;
  if (g.on !== null && g.on >= 0) {
    // Planks carry whoever stands on them.
    const p = m.planks[g.on] as Plank;
    const now = shift(p, state.time);
    const before = shift(p, state.time - STEP);
    g.x += now.x - before.x;
    g.y = p.y + now.y;
  }
  if (g.shuffle !== 0 && g.on !== null) {
    const x = g.x + g.shuffle * STEP;
    if (supported(state, m, g.on, x + Math.sign(g.shuffle) * w, g.y)) g.x = x;
  }
  const oldY = g.y;
  g.vx = clamp(g.vx, -RULES.topSpeed, RULES.topSpeed);
  g.vy = clamp(g.vy, -RULES.topSpeed, RULES.topSpeed);
  g.x += g.vx * STEP;
  g.wall = 0;
  if (g.x < w) {
    g.x = w;
    g.vx = Math.max(0, g.vx);
  }
  if (g.x > m.end - w) {
    g.x = m.end - w;
    g.vx = Math.min(0, g.vx);
  }
  for (const r of m.rocks) {
    if (g.x + w <= r.x0 - 0.02 || g.x - w >= r.x1 + 0.02 || g.y >= r.top - 0.02) continue;
    // Out through the nearer side.
    const left = g.x < (r.x0 + r.x1) / 2;
    const edge = left ? r.x0 - w : r.x1 + w;
    if (left ? g.x > edge : g.x < edge) g.x = edge;
    if (left ? g.vx > 0 : g.vx < 0) g.vx = 0;
    g.wall = left ? 1 : -1;
    // A goat with its chin over the edge climbs up by itself, and a dizzy one is dragged over it.
    const helped =
      (g.dizzy <= 0 && g.face === g.wall) || (pullOn(state, state.goats.indexOf(g))?.x ?? 0) * g.wall > 0.3;
    if (g.on === null && !g.holding && helped && r.top - g.y < RULES.mantle && g.vy > -9 && g.vy < 7) {
      g.vy = 7;
      g.vx = (left ? 1 : -1) * 3;
    }
  }

  const wasOn = g.on;
  const landing = g.vy;
  if (g.holding && (g.on === null || g.on < 0 || !fallenPlank(state, g.on))) return;
  g.holding = false;
  g.y += g.vy * STEP;
  g.on = null;
  if (g.vy > 0) return;
  let best = -Infinity;
  for (const r of m.rocks) {
    if (g.x + w * 0.7 <= r.x0 || g.x - w * 0.7 >= r.x1) continue;
    if (oldY >= r.top - 0.05 && g.y <= r.top + 0.001 && r.top > best) {
      best = r.top;
      g.on = -1;
    }
  }
  for (let i = 0; i < m.planks.length; i++) {
    const p = m.planks[i] as Plank;
    if (Math.abs(p.x0 - g.x) > 16 || fallenPlank(state, i)) continue;
    const now = shift(p, state.time);
    if (g.x + w * 0.7 <= p.x0 + now.x || g.x - w * 0.7 >= p.x1 + now.x) continue;
    const top = p.y + now.y;
    const topBefore = p.y + shift(p, state.time - STEP).y;
    if ((wasOn === i || oldY >= topBefore - 0.05) && (wasOn === i || g.y <= top + 0.001) && top > best) {
      best = top;
      g.on = i;
    }
  }
  if (g.on === null) return;
  g.y = best;
  g.vy = 0;
  g.air = 0;
  g.stoodAt = best;
  g.cling = RULES.clingSeconds;
  if (g.dizzy <= 0) g.slipped = null;
  if (g.on >= 0 && m.planks[g.on]?.loose && state.loose[g.on] === 0) {
    state.loose[g.on] = STEP;
    emit({ type: "crack", x: g.x, y: g.y });
  }
  if (wasOn === null && landing < -6)
    emit({ type: "land", seat: g.seat, x: g.x, y: g.y, power: clamp(-landing / RULES.fallSpeed, 0, 1) });
  for (let i = 0; i < m.route.length; i++) {
    const s = m.route[i] as Mountain["route"][0];
    if (s.plank !== g.on || (g.on === -1 && (g.x < s.x0 - w || g.x > s.x1 + w || Math.abs(s.y - best) > 0.1))) continue;
    g.stop = i;
    // On the line between two stops the later one counts.
    if (g.on >= 0 || g.x <= s.x1) break;
  }
}

/** Is there footing at this place, on the same rock or plank? */
function supported(state: State, m: Mountain, on: number, x: number, y: number): boolean {
  if (on < 0) return m.rocks.some((r) => x >= r.x0 && x <= r.x1 && Math.abs(r.top - y) < 0.05);
  const p = m.planks[on] as Plank;
  const { x: dx } = shift(p, state.time);
  return x >= p.x0 + dx && x <= p.x1 + dx;
}

function hit(state: State, g: Goat, vx: number, vy: number, emit: Emit): void {
  g.dizzy = RULES.dizzySeconds;
  g.safe = RULES.dizzySeconds + RULES.safeSeconds;
  g.vx = vx;
  g.vy = vy;
  g.on = null;
  g.air = 1;
  g.rising = false;
  g.holding = false;
  g.slipped ??= state.time;
  g.stats.dizzy++;
  emit({ type: "dizzy", seat: g.seat, x: g.x, y: g.y, buzz: [g.seat], power: 1 });
}

function meetDangers(state: State, m: Mountain, emit: Emit): void {
  for (const g of state.goats) {
    if (g.on !== null && g.dizzy <= 0) {
      for (const h of m.hay) {
        if (Math.abs(g.x - h.x) > 0.95 || Math.abs(g.y - h.y) > 0.1) continue;
        g.vy = RULES.bounce;
        g.on = null;
        g.air = 1;
        g.rising = false;
        emit({ type: "bounce", seat: g.seat, x: g.x, y: g.y });
      }
    }
    if (g.safe > 0) continue;
    for (const t of m.thorns) {
      if (g.x > t.x0 + 0.1 && g.x < t.x1 - 0.1 && g.y < t.y + 0.4 && g.y > t.y - 1) {
        hit(state, g, -g.face * 4, 9, emit);
        break;
      }
    }
    if (g.safe > 0) continue;
    for (const c of m.wheels) {
      const dx = g.x - wheelX(c, state.time);
      const dy = g.y + RULES.height / 2 - (c.y + c.radius);
      if (dx * dx + dy * dy > (c.radius + 0.34) ** 2) continue;
      hit(state, g, dx < 0 ? -6 : 6, 8, emit);
      break;
    }
  }
}

function wake(state: State, emit: Emit): void {
  const { goats } = state;
  // Everyone looks first, so that two goats cannot wake each other in one step.
  const helpers = goats.map((g) => {
    if (g.dizzy <= 0 || g.dizzy > RULES.dizzySeconds - RULES.dizzyLeast) return null;
    let best: Goat | null = null;
    let near: number = RULES.nudge;
    for (const other of goats) {
      if (other === g || other.dizzy > 0) continue;
      const d = Math.sqrt((other.x - g.x) ** 2 + (other.y - g.y) ** 2);
      if (d < near) {
        near = d;
        best = other;
      }
    }
    return best;
  });
  goats.forEach((g, i) => {
    if (g.dizzy <= 0) return;
    const helper = helpers[i];
    g.dizzy = helper ? 0 : Math.max(0, g.dizzy - STEP);
    if (g.dizzy > 0) return;
    g.safe = RULES.safeSeconds;
    if (g.on !== null) g.slipped = null;
    if (helper) helper.stats.woken++;
    emit({ type: "awake", seat: g.seat, x: g.x, y: g.y, ...(helper ? { buzz: [g.seat, helper.seat] } : {}) });
  });
}

function takeBells(state: State, m: Mountain, emit: Emit): void {
  m.bells.forEach((bell, i) => {
    if (state.bells[i]) return;
    let best: Goat | null = null;
    let near = 1.05;
    for (const g of state.goats) {
      const d = Math.sqrt((g.x - bell.x) ** 2 + (g.y + RULES.height / 2 - bell.y) ** 2);
      if (d < near) {
        near = d;
        best = g;
      }
    }
    if (!best) return;
    state.bells[i] = true;
    best.stats.bells++;
    emit({ type: "bell", seat: best.seat, x: bell.x, y: bell.y });
  });
}

function raiseFlag(state: State, m: Mountain, emit: Emit): void {
  const next = m.flags[state.flag + 1];
  if (!next || !state.goats.some((g) => g.on === -1 && g.x >= next.x)) return;
  state.flag++;
  state.falls = 0;
  emit({ type: "flag", x: next.x, y: next.y });
}

function checkFall(state: State, m: Mountain, emit: Emit): void {
  const { goats } = state;
  let footing = false;
  let hanging = 0;
  for (const g of goats) {
    if (g.dizzy <= 0 && (g.on !== null || g.holding)) footing = true;
    if (!g.holding || g.on === null) continue;
    hanging = Math.max(hanging, 1);
  }
  if (hanging) for (const g of goats) if (g.holding && g.on !== null && holdsSomeone(state, g)) g.stats.hauled += STEP;
  state.lost = footing ? 0 : state.lost + STEP;
  const floor = Math.min(
    m.floors[state.flag] as number,
    m.floors[Math.min(state.flag + 1, m.floors.length - 1)] as number,
  );
  const gone = goats.every((g) => g.y < floor - 5);
  if (state.lost < RULES.lostAfter && !gone) return;
  // Nobody can be lost while a dizzy herd lies on firm ground: then the first to wake goes on.
  if (!gone && goats.some((g) => g.on !== null)) return;
  let first = goats[0] as Goat;
  for (const g of goats) {
    const sooner = (g.slipped ?? Infinity) - (first.slipped ?? Infinity);
    // In the same moment it was the lower one.
    if (sooner < 0 || (g.slipped === first.slipped && g.y < first.y)) first = g;
  }
  first.stats.blamed++;
  state.blame = first.seat;
  state.falls++;
  state.phase = "fallen";
  state.pause = RULES.fallPause;
  emit({ type: "fallen", seat: first.seat, x: first.x, y: first.y, buzz: goats.map((g) => g.seat), power: 1 });
}

function holdsSomeone(state: Readonly<State>, g: Goat): boolean {
  const i = state.goats.indexOf(g);
  return [state.goats[i - 1], state.goats[i + 1]].some((o) => o?.hanging);
}

export function outcome(state: Readonly<State>): Outcome | null {
  if (!state.over) return null;
  if (state.phase !== "won") return { won: false, stars: 0, id: "missed" };
  const rung = state.bells.filter(Boolean).length;
  const many = rung >= state.bells.length * RULES.bellShare;
  const early = state.clock >= state.total * RULES.earlyShare;
  const stars = (1 + Number(many) + Number(early)) as 1 | 2 | 3;
  return { won: true, stars, id: stars === 3 ? "perfect" : "caught" };
}

/** Bells, wakes and hauling as one number. The herd never sees it, since only the outcome counts. */
export function result(state: Readonly<State>): Result | null {
  if (!state.over) return null;
  const of = (seat: number) => (state.goats.find((g) => g.seat === seat) as Goat).stats;
  const awards = giveAwards(
    state.goats.map((g) => g.seat),
    [
      // Among equals it goes to the goat that wears the bell at the end.
      { id: "scapegoat", value: (s) => of(s).blamed + (s === state.blame ? 0.5 : 0) },
      { id: "anchor", value: (s) => of(s).hauled },
      { id: "bellRinger", value: (s) => of(s).bells },
      { id: "alarmClock", value: (s) => of(s).woken },
      { id: "yoyo", value: (s) => of(s).kicks },
      { id: "seesStars", value: (s) => of(s).dizzy },
      { id: "springLegs", value: (s) => of(s).jumps },
    ],
    "herdAnimal",
  );
  return rank(
    state.goats.map(({ seat, stats }) => ({
      seat,
      score: stats.bells * 3 + stats.woken * 2 + Math.floor(stats.hauled),
      tiebreak: stats.jumps + stats.kicks,
      award: awards.get(seat) as string,
    })),
  );
}
