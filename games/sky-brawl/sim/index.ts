import {
  clamp,
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Result,
  type Rng,
  rand,
  randInt,
  randRange,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { type Ledge, ROOFS, type Roof, type Vent } from "./roofs.ts";
import { RULES } from "./rules.ts";

export type Aim = "side" | "up" | "down";

export interface Player {
  seat: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  weight: number;
  /** Index of the ledge under the feet, or -1 in the air. */
  on: number;
  hops: number;
  /** Time left in which a jump still counts as one from the ground. */
  forgive: number;
  wantJump: number;
  wantSwat: number;
  drop: number;
  gliding: boolean;
  /** Seconds that Swat has been held, or null. */
  charge: number | null;
  aim: Aim;
  /** Seconds since the swing began, or null. */
  swing: number | null;
  power: number;
  struck: number[];
  landedHit: boolean;
  stun: number;
  /** In the air because of a hit, until the feet touch something. */
  flying: boolean;
  /** Who gets the point if this player falls now, or -1. */
  hitBy: number;
  credit: number;
  safe: number;
  /** Seconds until the return, or null while in play. */
  out: number | null;
  /** Takes part in the present round. In the storm only those who are level do. */
  plays: boolean;
  points: number;
  knockouts: number;
  falls: number;
  hits: number;
  clashes: number;
  glided: number;
  /** Knockouts of the leader. */
  toppled: number;
}

export interface Wind {
  /** -1 left, 1 right, 0 none. */
  x: number;
  /** 1 when the whole roof has an updraft. */
  up: number;
  /** 0 none, 1 breeze, 2 gale. */
  strength: number;
}

export type Phase = "ready" | "play" | "last" | "between" | "over";

export interface State {
  /** Never changes. Bots draw their moods from it. */
  seed: number;
  rng: Rng;
  rounds: number;
  round: number;
  roof: number;
  phase: Phase;
  /** Seconds left in the phase. */
  clock: number;
  time: number;
  freeze: number;
  storm: boolean;
  wind: Wind;
  next: Wind;
  /** Seconds until `next` arrives. */
  change: number;
  /** The wind that is felt. It follows `wind` within half a second. */
  gust: { x: number; up: number };
  players: Player[];
  /** Winner of the storm, once it is over. */
  champion: number | null;
}

const CALM: Wind = { x: 0, up: 0, strength: 0 };

export const roofOf = (state: Readonly<State>): Roof => ROOFS[state.roof] as Roof;
export const inPlay = (p: Readonly<Player>) => p.plays && p.out === null;
/** 0 with full weight, 1 when as light as possible. */
export const lightness = (p: Readonly<Player>) => (RULES.weight - p.weight) / (RULES.weight - RULES.weightMin);

/** The only player in front, once someone has points. Knocking them out pays double. */
export function leader(state: Readonly<State>): Player | null {
  let best: Player | null = null;
  let level = false;
  for (const p of state.players) {
    if (!best || p.points > best.points) {
      best = p;
      level = false;
    } else if (p.points === best.points) level = true;
  }
  return best && best.points > 1 && !level ? best : null;
}

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const state: State = {
    seed: setup.seed,
    rng,
    rounds: setup.length === "quick" ? 1 : RULES.rounds,
    round: 0,
    roof: 0,
    phase: "ready",
    clock: RULES.readySeconds,
    time: 0,
    freeze: 0,
    storm: false,
    wind: { ...CALM },
    next: { ...CALM },
    change: 0,
    gust: { x: 0, up: 0 },
    champion: null,
    players: setup.seats.map(({ id }) => ({
      seat: id,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      face: 1,
      weight: RULES.weight,
      on: -1,
      hops: 1,
      forgive: 0,
      wantJump: 0,
      wantSwat: 0,
      drop: 0,
      gliding: false,
      charge: null,
      aim: "side",
      swing: null,
      power: 1,
      struck: [],
      landedHit: false,
      stun: 0,
      flying: false,
      hitBy: -1,
      credit: 0,
      safe: 0,
      out: null,
      plays: true,
      points: 0,
      knockouts: 0,
      falls: 0,
      hits: 0,
      clashes: 0,
      glided: 0,
      toppled: 0,
    })),
  };
  // A quick match is played on any of the roofs. A full one visits them all.
  if (state.rounds === 1) state.roof = randInt(rng, ROOFS.length);
  setUpRound(state);
  return state;
}

/** Puts everyone who plays on the roof, evenly spread, in an order drawn by lot. */
function setUpRound(state: State): void {
  const playing = state.players.filter((p) => p.plays);
  const spots = startSpots(roofOf(state), playing.length);
  shuffle(state.rng, playing).forEach((p, i) => {
    const spot = spots[i] as { x: number; y: number };
    fresh(p);
    p.x = spot.x;
    p.y = spot.y;
    p.face = spot.x > 0 ? -1 : 1;
    p.weight = state.storm ? RULES.stormWeight : RULES.weight;
  });
  state.phase = "ready";
  state.clock = RULES.readySeconds;
  state.gust = { x: 0, up: 0 };
  if (state.storm) {
    state.wind = { x: rand(state.rng) < 0.5 ? -1 : 1, up: 0, strength: RULES.stormStart };
    state.next = state.wind;
    return;
  }
  state.wind = { ...CALM };
  state.next = drawWind(state);
  state.change = RULES.forecast;
}

/** Places on the houses, the same on the left and on the right. */
export function startSpots(roof: Roof, count: number): { x: number; y: number }[] {
  const houses = roof.ledges.filter((l) => l.kind === "house").sort((a, b) => a.x - b.x);
  const room = (l: Ledge) => l.half * 2 - 2;
  const total = houses.reduce((sum, l) => sum + room(l), 0);
  return Array.from({ length: count }, (_, i) => {
    let along = ((i + 0.5) / count) * total;
    for (const l of houses) {
      if (along <= room(l)) return { x: l.x - l.half + 1 + along, y: l.y };
      along -= room(l);
    }
    const last = houses.at(-1) as Ledge;
    return { x: last.x, y: last.y };
  });
}

function fresh(p: Player): void {
  Object.assign(p, {
    vx: 0,
    vy: 0,
    weight: RULES.weight,
    on: -1,
    hops: 1,
    forgive: 0,
    wantJump: 0,
    wantSwat: 0,
    drop: 0,
    gliding: false,
    charge: null,
    aim: "side",
    swing: null,
    struck: [],
    landedHit: false,
    stun: 0,
    flying: false,
    hitBy: -1,
    credit: 0,
    safe: 0,
    out: null,
  });
}

function drawWind(state: State): Wind {
  // The first roof of a full match is the forgiving one: breezes only.
  const gentle = state.rounds > 1 && state.round === 0;
  const before = state.wind;
  for (;;) {
    const roll = rand(state.rng);
    const wind: Wind =
      roll < 0.12
        ? { ...CALM }
        : roll < 0.3
          ? { x: 0, up: 1, strength: 1 }
          : {
              x: rand(state.rng) < 0.5 ? -1 : 1,
              up: 0,
              strength: gentle || rand(state.rng) < 0.45 ? 1 : 2,
            };
    // It always changes, or the board would have nothing to say.
    if (wind.x !== before.x || wind.up !== before.up || wind.strength !== before.strength) return wind;
  }
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  if (state.freeze > 0) {
    state.freeze -= STEP;
    // Presses during the short stop still count.
    for (const p of state.players) remember(p, inputs[p.seat] ?? NO_INPUT);
    return;
  }
  const before = state.clock;
  state.time += STEP;
  state.clock -= STEP;
  switch (state.phase) {
    case "ready":
      if (state.clock <= 0) {
        state.phase = "play";
        state.clock = state.storm ? 60 : state.rounds === 1 ? RULES.quickSeconds : RULES.roundSeconds;
        emit({ type: "go" });
      }
      break;
    case "play":
      if (!state.storm && before > 0 && before <= 5 && Math.ceil(before) !== Math.ceil(state.clock))
        emit({ type: "tick", power: Math.ceil(state.clock) / 5 });
      if (!state.storm && state.clock <= 0) {
        state.phase = "last";
        state.clock = RULES.lastFlight;
        emit({ type: "whistle" });
      }
      break;
    case "last":
      if (state.clock <= 0 || !state.players.some((p) => inPlay(p) && p.on < 0 && p.hitBy >= 0)) endRound(state, emit);
      break;
    case "between":
      if (state.clock <= 0) nextRound(state, emit);
      break;
  }
  if (state.phase === "between" || state.phase === "over") {
    // Everyone lets go, lands and stands still.
    for (const p of state.players) if (inPlay(p)) move(state, p, NO_INPUT, emit);
    return;
  }
  blow(state, emit);
  for (const p of state.players) if (p.plays) move(state, p, inputs[p.seat] ?? NO_INPUT, emit);
  part(state);
  hit(state, emit);
  leave(state, emit);
}

function blow(state: State, emit: Emit): void {
  if (state.storm) {
    if (state.phase === "play") state.wind = { ...state.wind, strength: state.wind.strength + RULES.stormGrow * STEP };
  } else if (state.phase === "play") {
    const before = state.change;
    state.change -= STEP;
    if (before > RULES.forecast && state.change <= RULES.forecast) emit({ type: "forecast" });
    if (state.change <= 0) {
      state.wind = state.next;
      state.next = drawWind(state);
      state.change = randRange(state.rng, RULES.windMin, RULES.windMax);
      emit({ type: "wind", power: state.wind.strength / 2, x: state.wind.x * 20 });
    }
  }
  const { wind, gust } = state;
  const follow = 6 * STEP;
  gust.x += (wind.x * wind.strength - gust.x) * follow;
  gust.up += (wind.up * wind.strength - gust.up) * follow;
}

function remember(p: Player, i: Input): void {
  if (i.pressedA) p.wantJump = RULES.buffer;
  if (i.pressedB) p.wantSwat = RULES.buffer;
}

function toward(v: number, goal: number, most: number): number {
  return v < goal ? Math.min(goal, v + most) : Math.max(goal, v - most);
}

export const inVent = (roof: Roof, x: number, y: number): Vent | undefined =>
  roof.vents.find((v) => Math.abs(x - v.x) < RULES.ventHalf && y > v.y - 6 && y < v.y + v.height);

function move(state: State, p: Player, i: Input, emit: Emit): void {
  if (p.out !== null) {
    p.out -= STEP;
    if (p.out <= 0 && !state.storm && state.phase === "play") comeBack(state, p, emit);
    return;
  }
  const roof = roofOf(state);
  remember(p, i);
  p.wantJump -= STEP;
  p.wantSwat -= STEP;
  p.drop = Math.max(0, p.drop - STEP);
  p.safe = Math.max(0, p.safe - STEP);
  p.credit -= STEP;
  if (p.credit <= 0) p.hitBy = -1;
  p.forgive = p.on >= 0 ? RULES.forgive : p.forgive - STEP;

  const carried = 1 + lightness(p) * RULES.windLight;
  if (p.stun > 0) {
    p.stun -= STEP;
    p.gliding = false;
    p.vx += state.gust.x * RULES.windFlying * carried * STEP;
    p.vx *= 1 - RULES.drag * STEP;
    p.vy -= (RULES.gravity * 0.62 - state.gust.up * 8) * STEP;
    p.vy = Math.max(p.vy, -RULES.fallMax);
  } else {
    swat(state, p, i, emit);
    steer(state, p, i, carried, roof, emit);
  }
  travel(p, i, roof, emit);
}

function swat(state: State, p: Player, i: Input, emit: Emit): void {
  if (p.swing !== null) {
    p.swing += STEP;
    const recover = p.landedHit ? RULES.recoverHit : RULES.recover;
    if (p.swing >= RULES.windup + RULES.active + recover) p.swing = null;
    return;
  }
  // Nobody can swat after the whistle, not even with one that was held before it.
  if (state.phase !== "play") {
    p.charge = null;
    return;
  }
  if (p.charge === null) {
    if (p.wantSwat <= 0) return;
    p.wantSwat = 0;
    p.charge = 0;
    p.safe = 0;
  }
  if (Math.abs(i.x) > 0.25) p.face = i.x > 0 ? 1 : -1;
  p.aim =
    i.y > 0.5 && i.y > Math.abs(i.x) * 0.8 ? "up" : i.y < -0.5 && -i.y > Math.abs(i.x) && p.on < 0 ? "down" : "side";
  p.charge += STEP;
  if (i.b && p.charge < RULES.chargeMax) return;
  const held = clamp((p.charge - RULES.chargeFrom) / (RULES.chargeFull - RULES.chargeFrom), 0, 1);
  p.power = 1 + held * 0.6;
  p.charge = null;
  p.swing = 0;
  p.struck = [];
  p.landedHit = false;
  p.gliding = false;
  if (p.aim === "side") p.vx += p.face * RULES.step * (p.on >= 0 ? 1 : 0.4);
  if (p.aim === "up" && p.on < 0) p.vy = Math.max(p.vy, 4);
  emit({ type: "swat", seat: p.seat, x: p.x, y: p.y, power: held });
}

function steer(state: State, p: Player, i: Input, carried: number, roof: Roof, emit: Emit): void {
  const ground = p.on >= 0;
  const x = Math.abs(i.x) < 0.15 ? 0 : i.x;
  if (x !== 0 && p.swing === null && p.charge === null) p.face = x > 0 ? 1 : -1;
  const pace = p.charge !== null && ground ? RULES.chargePace : 1;

  if (i.y < -0.85 && p.charge === null && roof.ledges[p.on]?.kind === "plank") {
    p.drop = RULES.dropSeconds;
    p.on = -1;
    p.forgive = 0;
  }
  if (p.wantJump > 0) {
    const standing = p.on >= 0 || p.forgive > 0;
    if (standing || p.hops > 0) {
      p.wantJump = 0;
      if (!standing) p.hops--;
      p.vy = standing ? RULES.jump : RULES.hop;
      p.on = -1;
      p.forgive = 0;
      p.flying = false;
      p.gliding = false;
      emit({ type: standing ? "jump" : "hop", seat: p.seat, x: p.x, y: p.y });
    }
  }

  const strength = Math.abs(state.gust.x);
  if (p.on >= 0) {
    const shove = Math.sign(state.gust.x) * Math.max(0, strength - RULES.stormPush) * RULES.stormShove;
    p.vx = toward(p.vx, x * RULES.run * pace + shove, (x === 0 ? RULES.runStop : RULES.runGain) * STEP);
    p.gliding = false;
    return;
  }
  const opened = p.gliding;
  p.gliding = i.a && (opened || p.vy < 2) && p.swing === null && p.charge === null;
  if (p.gliding && !opened) emit({ type: "open", seat: p.seat, x: p.x, y: p.y });
  if (p.gliding) p.glided += STEP;
  const drift = state.gust.x * (p.gliding ? RULES.windGlide : RULES.windFall) * carried;
  p.vx = toward(p.vx, x * RULES.run * (p.gliding ? 0.8 : 0.95) + drift, RULES.airGain * STEP);

  const vent = inVent(roof, p.x, p.y);
  if (p.gliding) {
    const lift = vent ? RULES.ventRise : state.gust.up > 0.1 ? state.gust.up * 4.5 * carried : -RULES.glideFall;
    const goal = p.y > RULES.liftTop && lift > 0 ? -1 : lift;
    p.vy = toward(p.vy, goal, (vent ? 90 : 70) * STEP);
  } else {
    // Holding the button makes a jump higher than a tap.
    const cut = p.vy > 0 && !i.a && !p.flying ? 1.7 : 1;
    p.vy = Math.max(p.vy - (RULES.gravity * cut - state.gust.up * 10 - (vent ? 18 : 0)) * STEP, -RULES.fallMax);
  }
}

function travel(p: Player, i: Input, roof: Roof, emit: Emit): void {
  const [fromX, fromY] = [p.x, p.y];
  p.x += p.vx * STEP;
  p.y += p.vy * STEP;
  const side = 0.6;
  for (const l of roof.ledges) {
    // Walls of a house. Someone whose feet were above the roof lands on it instead.
    if (l.kind !== "house" || fromY >= l.y - 0.45 || p.y >= l.y - 0.45) continue;
    const reach = l.half + side;
    if (Math.abs(p.x - l.x) >= reach) continue;
    p.x = l.x + (fromX < l.x ? -reach : reach);
    if (p.stun > 0 && Math.abs(p.vx) > 14) {
      p.vx *= -0.4;
      emit({ type: "wall", seat: p.seat, x: p.x, y: p.y });
    } else p.vx = 0;
  }
  const was = p.on;
  p.on = -1;
  if (p.vy > 0) return;
  let best = -1;
  roof.ledges.forEach((l, index) => {
    if (Math.abs(p.x - l.x) > l.half + 0.35) return;
    const slack = l.kind === "house" ? 0.5 : 0.05;
    if (fromY < l.y - slack || p.y > l.y) return;
    if (l.kind === "plank" && p.drop > 0) return;
    // While falling, a stick held down passes through planks.
    if (l.kind === "plank" && was < 0 && i.y < -0.75 && p.stun <= 0 && p.swing === null) return;
    if (best < 0 || l.y > (roof.ledges[best] as Ledge).y) best = index;
  });
  if (best < 0) return;
  p.y = (roof.ledges[best] as Ledge).y;
  // Someone who is hit straight down bounces.
  if (p.stun > 0.05 && p.vy < -12) {
    p.vy *= -0.55;
    emit({ type: "bounce", seat: p.seat, x: p.x, y: p.y, power: 0.5 });
    return;
  }
  if (was < 0 && p.vy < -6) emit({ type: "land", seat: p.seat, x: p.x, y: p.y, power: clamp(-p.vy / 25, 0, 1) });
  p.vy = 0;
  p.on = best;
  p.hops = 1;
  if (p.flying && p.stun <= 0) p.flying = false;
}

/** People do not stand inside each other. Everyone is moved from the same picture. */
function part(state: State): void {
  const { players } = state;
  const push = players.map((p) => {
    if (!inPlay(p) || p.on < 0) return 0;
    let sum = 0;
    for (const q of players) {
      if (q === p || !inPlay(q) || q.on !== p.on) continue;
      const d = p.x - q.x;
      if (Math.abs(d) < 1.3) sum += Math.sign(d) * (1.3 - Math.abs(d));
    }
    return sum;
  });
  players.forEach((p, i) => {
    p.x += clamp((push[i] as number) * 5 * STEP, -0.08, 0.08);
  });
}

export const swinging = (p: Readonly<Player>) =>
  p.swing !== null && p.swing >= RULES.windup && p.swing < RULES.windup + RULES.active;

/** Middle of the area that a swat reaches. */
export function swatSpot(p: Readonly<Player>): [number, number] {
  if (p.aim === "up") return [p.x + p.face * 0.25, p.y + 2.7];
  if (p.aim === "down") return [p.x + p.face * 0.25, p.y - 0.5];
  return [p.x + p.face * 1.45, p.y + 1.1];
}

function reaches(p: Readonly<Player>, q: Readonly<Player>): boolean {
  const [x, y] = swatSpot(p);
  return Math.hypot(q.x - x, q.y + 1.05 - y) < RULES.reach + RULES.body;
}

/** Finds all hits first and applies them afterwards, so the order of seats never matters. */
function hit(state: State, emit: Emit): void {
  const { players } = state;
  const found: { from: Player; to: Player; clash: boolean }[] = [];
  for (const p of players) {
    if (!inPlay(p) || !swinging(p)) continue;
    for (const q of players) {
      if (q === p || !inPlay(q) || q.safe > 0 || p.struck.includes(q.seat)) continue;
      if (!reaches(p, q)) continue;
      const answers = q.swing !== null && q.swing < RULES.windup + RULES.active && reaches(q, p);
      const clash = answers && !q.struck.includes(p.seat) && Math.abs(p.power - q.power) < RULES.clashGap;
      // In an uneven clash only the stronger swat counts.
      if (answers && !clash && p.power < q.power) continue;
      found.push({ from: p, to: q, clash });
      // The answer may have begun a moment later. It still throws both apart.
      if (clash && !swinging(q)) found.push({ from: q, to: p, clash });
    }
  }
  if (found.length === 0) return;
  // What everyone weighed and where they were before any of it.
  const pushes = found.map(({ from, to, clash }) => ({ from, to, clash, ...launch(from, to, clash) }));
  const thrown = new Map<Player, { vx: number; vy: number; count: number; hard: number; by: Player | null }>();
  for (const { from, to, clash, vx, vy, speed } of pushes) {
    from.struck.push(to.seat);
    from.landedHit = true;
    const t = thrown.get(to) ?? { vx: 0, vy: 0, count: 0, hard: 0, by: null };
    t.vx += vx;
    t.vy += vy;
    t.count++;
    // Of several hits in one step, the hardest gets the credit. Equal ones are settled by lot.
    if (speed > t.hard || (speed === t.hard && rand(state.rng) < 0.5)) t.by = from;
    t.hard = Math.max(t.hard, speed);
    thrown.set(to, t);
    if (clash) {
      from.clashes++;
      if (from.seat < to.seat || !pushes.some((o) => o.from === to && o.to === from))
        emit({ type: "clash", x: (from.x + to.x) / 2, y: from.y + 1.2, seat: from.seat, buzz: [from.seat, to.seat] });
      continue;
    }
    from.hits++;
    to.weight = Math.max(RULES.weightMin, to.weight - RULES.weightPerHit * from.power);
    emit({
      type: "hit",
      seat: to.seat,
      x: to.x,
      y: to.y + 1.1,
      power: clamp(speed / 45, 0, 1),
      text: String(from.seat),
      buzz: [from.seat, to.seat],
    });
    if (from.power > 1.4) state.freeze = Math.max(state.freeze, RULES.freezeCharged);
  }
  for (const [p, t] of thrown) {
    p.vx = t.vx / t.count;
    p.vy = t.vy / t.count;
    p.stun = RULES.stun + t.hard * RULES.stunPerSpeed;
    p.flying = true;
    p.on = -1;
    p.forgive = 0;
    p.hops = 1;
    p.charge = null;
    p.swing = null;
    p.gliding = false;
    if (t.by) {
      p.hitBy = t.by.seat;
      p.credit = RULES.creditSeconds;
    }
  }
}

function launch(from: Readonly<Player>, to: Readonly<Player>, clash: boolean) {
  if (clash) {
    const away = to.x === from.x ? from.face : Math.sign(to.x - from.x);
    return { vx: away * 13, vy: 7, speed: 9 };
  }
  const speed = (RULES.launch + RULES.launchLight * lightness(to) ** 1.25) * (0.55 + from.power * 0.45);
  const [x, y] =
    from.aim === "side"
      ? [from.face * 0.82, 0.57]
      : from.aim === "up"
        ? [clamp((to.x - from.x) * 0.3, -0.3, 0.3), 0.8]
        : to.on >= 0
          ? [from.face * 0.4, 0.8]
          : [from.face * 0.25, -0.95];
  return { vx: x * speed, vy: y * speed, speed };
}

function leave(state: State, emit: Emit): void {
  const gone = state.players.filter(
    (p) => inPlay(p) && (Math.abs(p.x) > RULES.sideLine || p.y < RULES.floorLine || p.y > RULES.topLine),
  );
  if (gone.length === 0) return;
  // The crown counts as it was before this step.
  const crowned = leader(state);
  for (const p of gone) {
    const by = state.players.find((q) => q.seat === p.hitBy);
    p.out = RULES.respawnSeconds;
    p.falls++;
    let points = 0;
    if (state.storm) {
      if (by) by.knockouts++;
    } else if (by) {
      points = p === crowned ? RULES.leaderKnockout : RULES.knockout;
      by.points += points;
      by.knockouts++;
      if (p === crowned) by.toppled++;
    }
    emit({
      type: "out",
      seat: p.seat,
      x: clamp(p.x, -RULES.sideLine, RULES.sideLine),
      y: clamp(p.y, RULES.floorLine, RULES.topLine),
      power: points / 2,
      text: by ? `${by.seat}` : "",
      buzz: by ? [p.seat, by.seat] : [p.seat],
    });
  }
  if (!state.storm) {
    // After the points for others, so that two falls in one step cost everyone the same.
    // After the clock nobody loses anything by their own fault.
    if (state.phase === "play") for (const p of gone) if (p.hitBy < 0) p.points = Math.max(0, p.points + RULES.ownFall);
    state.freeze = RULES.freezeOut;
    return;
  }
  const left = state.players.filter(inPlay);
  if (left.length > 1) return;
  // If the last ones went in the same step, whoever got less far wins, and after that the lot.
  const beyond = (p: Player) => Math.max(Math.abs(p.x) - RULES.sideLine, RULES.floorLine - p.y, p.y - RULES.topLine);
  const winner = left[0] ?? shuffle(state.rng, gone).reduce((a, b) => (beyond(b) < beyond(a) ? b : a));
  finish(state, winner, emit);
}

const topPlayers = (state: Readonly<State>) => {
  const best = Math.max(...state.players.map((p) => p.points));
  return state.players.filter((p) => p.points === best);
};

function endRound(state: State, emit: Emit): void {
  state.freeze = 0;
  const level = topPlayers(state);
  if (state.round >= state.rounds - 1 && level.length === 1) {
    finish(state, level[0] as Player, emit);
    return;
  }
  state.phase = "between";
  state.clock = RULES.betweenSeconds;
  emit({ type: "roundover", power: state.round >= state.rounds - 1 ? 1 : 0 });
}

function nextRound(state: State, emit: Emit): void {
  if (state.round >= state.rounds - 1) {
    const level = topPlayers(state);
    state.storm = true;
    state.roof = 0;
    for (const p of state.players) p.plays = level.includes(p);
  } else {
    state.round++;
    state.roof = state.round;
  }
  setUpRound(state);
  emit({ type: "round" });
}

function finish(state: State, winner: Player, emit: Emit): void {
  state.champion = winner.seat;
  state.phase = "over";
  state.clock = 0;
  emit({ type: "win", seat: winner.seat, x: winner.x, y: winner.y });
}

function comeBack(state: State, p: Player, emit: Emit): void {
  const others = state.players.filter(inPlay);
  const room = (x: number) => Math.min(30, ...others.map((q) => Math.abs(q.x - x)));
  const spots = shuffle(state.rng, [-8, -4, 4, 8]);
  fresh(p);
  p.x = spots.reduce((a, b) => (room(b) > room(a) ? b : a));
  p.y = RULES.respawnY;
  p.safe = RULES.safeSeconds;
  p.face = p.x > 0 ? -1 : 1;
  emit({ type: "back", seat: p.seat, x: p.x, y: p.y });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "over" || state.clock > -RULES.overSeconds) return null;
  const by = (seat: number) => state.players.find((p) => p.seat === seat) as Player;
  const awards = giveAwards(
    state.players.map((p) => p.seat),
    [
      { id: "mostSwatsLanded", value: (s) => by(s).hits },
      { id: "crownThief", value: (s) => by(s).toppled },
      { id: "longestUnderTheUmbrella", value: (s) => by(s).glided },
      { id: "bestFencer", value: (s) => by(s).clashes },
      { id: "mostFrequentFlyer", value: (s) => by(s).falls },
      { id: "bouncer", value: (s) => by(s).knockouts },
    ],
    "feetOnTheRoof",
  );
  return rank(
    state.players.map((p) => ({
      seat: p.seat,
      score: p.points,
      tiebreak: p.seat === state.champion ? 1e6 : p.knockouts * 1000 - p.falls * 10 + p.hits / 100,
      award: awards.get(p.seat) as string,
    })),
  );
}
