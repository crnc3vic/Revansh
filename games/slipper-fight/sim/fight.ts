import { angleTo, clamp, damp, type Input, rand, STEP } from "@gamerr/kit";
import type { Spot } from "./islands.ts";
import { RULES } from "./rules.ts";
import {
  find,
  holds,
  inHand,
  islandOf,
  isPot,
  isSea,
  nearestFloor,
  type Out,
  onIce,
  type Patch,
  type Player,
  pushOut,
  rivals,
  type Slipper,
  type State,
  sees,
  stopsSlipper,
} from "./state.ts";

const MOST_PATCHES = 140;
const count = (v: number) => Math.max(0, v - STEP);

/** Everything one player does in a step, apart from what it does to others. */
export function act(state: State, p: Player, input: Input, out: Out): void {
  p.dash = count(p.dash);
  p.dashRest = count(p.dashRest);
  p.slap = count(p.slap);
  p.slapRest = count(p.slapRest);
  p.safe = count(p.safe);
  p.pushed = count(p.pushed);
  p.pushFor = count(p.pushFor);
  p.dizzy = count(p.dizzy);
  p.twinRest = count(p.twinRest);
  if (p.pushFor === 0) p.pushBy = -1;
  state.held[p.seat] = false;
  if (p.status !== "up") return;

  let { x, y } = input;
  if (p.dizzy > 0) {
    x = -x;
    y = -y;
  }
  const push = Math.hypot(x, y);
  if (push > 1) {
    x /= push;
    y /= push;
  }
  const aims = push > 0.2;
  const steered = steer(state, p, input.a, x, y);
  state.held[p.seat] = steered;
  // Throws must go exactly where the stick points now, so nothing smooths this. The view does.
  if (aims && !steered && p.slap === 0) p.dir = Math.atan2(y, x);
  const fights = state.phase === "fight";
  const free = fights || state.phase === "won" || (state.phase === "shuffle" && p.hidden);
  if (!free) return;
  if (steered) x = y = 0;

  if (fights && (p.tap > 0 || p.dashTap > 0) && p.hidden) {
    p.hidden = false;
    p.safe = 0.25;
    out.emit({ type: "reveal", seat: p.seat, x: p.x, y: p.y });
  }
  if (fights && p.tap > 0) button(state, p, out);
  if (fights && p.dashTap > 0 && p.dashRest === 0) dash(state, p, out);

  const ground = onIce(state, p.x, p.y);
  if (p.dash === 0) {
    const speed = p.hidden
      ? RULES.propWalk
      : RULES.walk *
        (p.powers.includes("coffee") ? RULES.coffee : 1) *
        (state.gold?.seat === p.seat ? RULES.goldSlow : 1);
    const grip = damp(p.pushed > 0 ? RULES.pushGrip : ground ? RULES.iceGrip : RULES.grip, STEP);
    p.vx += (x * speed - p.vx) * grip;
    p.vy += (y * speed - p.vy) * grip;
  }
  const from = { x: p.x, y: p.y };
  p.x += p.vx * STEP;
  p.y += p.vy * STEP;
  const pace = Math.hypot(p.vx, p.vy);
  p.stats.walked += pace * STEP;
  p.still = pace < 0.6 && p.slap === 0 && p.tap === 0 && p.dash === 0 ? p.still + STEP : 0;
  pushOut(islandOf(state), p, RULES.body);
  keepOn(state, p, from);
}

/** Nobody walks off the ground, only along its edge. A dash and a push still carry over it. */
function keepOn(state: Readonly<State>, p: Player, from: Spot): void {
  if (p.dash > 0 || p.pushed > 0 || holds(state, p.x, p.y) || !holds(state, from.x, from.y)) return;
  if (holds(state, p.x, from.y)) {
    p.y = from.y;
    p.vy = 0;
  } else if (holds(state, from.x, p.y)) {
    p.x = from.x;
    p.vx = 0;
  } else {
    p.x = from.x;
    p.y = from.y;
    p.vx = p.vy = 0;
  }
}

/** Bends the flight of a slipper on a string. She stands still meanwhile. */
function steer(state: State, p: Player, held: boolean, x: number, y: number): boolean {
  if (!held || !p.powers.includes("string")) return false;
  const s = state.slippers.find((o) => o.seat === p.seat && !o.extra && o.state === "out" && o.flown > 3);
  if (!s) return false;
  if (Math.hypot(x, y) > 0.2) {
    const now = Math.atan2(s.dy, s.dx);
    const turn = RULES.stringTurn * STEP;
    const a = now + clamp(angleTo(now, Math.atan2(y, x)), -turn, turn);
    s.dx = Math.cos(a);
    s.dy = Math.sin(a);
  }
  return true;
}

/** One button: slap when somebody is close, otherwise throw, and call the slipper when the hand is empty. */
function button(state: State, p: Player, out: Out): void {
  if (p.slapRest > 0) return;
  if (inHand(state, p) > 0) {
    const near = closeBy(state, p);
    p.tap = 0;
    if (near) {
      p.dir = Math.atan2(near.y - p.y, near.x - p.x);
      slap(p, out);
    } else throwSlipper(state, p, out);
    return;
  }
  const mine = state.slippers.filter((s) => s.seat === p.seat && !s.extra);
  if (p.powers.includes("call")) {
    const s = mine.find((o) => o.state !== "home") ?? mine[0];
    if (s) jumpTo(state, p, s, out);
    return;
  }
  // A press on a slipper that is nearly home waits for it, and then throws again.
  const away = mine.filter((s) => s.state === "floor" || (s.state === "out" && s.flown > 1.5));
  if (away.length === 0) return;
  p.tap = 0;
  for (const s of away) {
    s.state = "home";
    out.emit({ type: "call", seat: p.seat, x: s.x, y: s.y });
  }
}

function slap(p: Player, out: Out): void {
  p.slap = RULES.slapTime;
  p.slapRest = RULES.slapRest;
  p.stats.slaps++;
  out.emit({ type: "slap", seat: p.seat, x: p.x, y: p.y });
}

/** Someone or something worth a slap, or null. A flowerpot is never noticed, so that nobody is given away. */
function closeBy(state: Readonly<State>, p: Player): Spot | null {
  const island = islandOf(state);
  let best: Spot | null = null;
  let near = Number.POSITIVE_INFINITY;
  const look = (at: Spot, reach: number, wide: number) => {
    const d = Math.hypot(at.x - p.x, at.y - p.y);
    if (d >= near || d > reach || !sees(island, p.x, p.y, at.x, at.y)) return;
    if (d > 0.5 && Math.abs(angleTo(p.dir, Math.atan2(at.y - p.y, at.x - p.x))) > wide) return;
    near = d;
    best = at;
  };
  for (const o of state.players)
    if (o.status === "up" && rivals(state, p.seat, o.seat) && (o.hidden || !isPot(o)))
      look(o, RULES.slapNotice, RULES.slapWide);
  for (const t of state.twins) if (rivals(state, p.seat, t.seat)) look(t, RULES.slapNotice, RULES.slapWide);
  if (state.hunters.includes(p.seat)) for (const o of state.props) look(o, RULES.slapNotice, RULES.slapWide);
  for (const s of state.slippers) {
    if (s.state === "floor" || !rivals(state, p.seat, s.seat)) continue;
    const nears = (p.x - s.x) * s.dx + (p.y - s.y) * s.dy;
    if (nears > 0.3) look(s, RULES.slapNotice, 2);
  }
  return best;
}

function throwSlipper(state: State, p: Player, out: Out): void {
  const angle = aim(state, p);
  p.dir = angle;
  p.stats.throws++;
  p.slapRest = 0.12;
  const has = (power: Player["powers"][number]) => p.powers.includes(power);
  const fan = has("sale") ? [0, 1, -1, 2, -2] : [0];
  for (const k of fan) {
    const a = angle + k * RULES.saleSpread;
    state.slippers.push({
      id: state.nextId++,
      seat: p.seat,
      state: "out",
      x: p.x + Math.cos(a) * 0.6,
      y: p.y + Math.sin(a) * 0.6,
      dx: Math.cos(a),
      dy: Math.sin(a),
      flown: 0,
      extra: k !== 0,
      fire: has("fire") && k === 0,
      ice: has("ice") && k === 0,
      boom: has("boom"),
      ghost: has("ghost"),
      fuse: 0,
      drip: 1.5,
    });
  }
  out.emit({ type: "throw", seat: p.seat, x: p.x, y: p.y, z: angle });
}

/** Turns a throw a little towards the rival who is nearest to its line. */
function aim(state: Readonly<State>, p: Player): number {
  const island = islandOf(state);
  let best = p.dir;
  let off: number = RULES.aimHelp;
  const look = (at: Spot) => {
    const d = Math.hypot(at.x - p.x, at.y - p.y);
    const a = Math.atan2(at.y - p.y, at.x - p.x);
    const turn = Math.abs(angleTo(p.dir, a));
    if (d > RULES.aimReach || turn >= off || !sees(island, p.x, p.y, at.x, at.y)) return;
    off = turn;
    best = a;
  };
  for (const o of state.players)
    if (o.status === "up" && rivals(state, p.seat, o.seat) && (o.hidden || !isPot(o))) look(o);
  for (const t of state.twins) if (rivals(state, p.seat, t.seat)) look(t);
  if (state.hunters.includes(p.seat)) for (const o of state.props) look(o);
  return best;
}

/** House call: she goes to the slipper, not the slipper to her. */
function jumpTo(state: State, p: Player, s: Slipper, out: Out): void {
  p.tap = 0;
  out.emit({ type: "leave", seat: p.seat, x: p.x, y: p.y });
  const to = holds(state, s.x, s.y) ? s : nearestFloor(state, s.x, s.y);
  p.x = to.x;
  p.y = to.y;
  p.vx = p.vy = p.over = p.outFor = 0;
  pushOut(islandOf(state), p, RULES.body);
  state.slippers = state.slippers.filter((o) => o !== s);
  p.slapRest = RULES.slapRest;
  p.stats.slaps++;
  out.emit({ type: "jump", seat: p.seat, x: p.x, y: p.y });
  for (const o of state.players) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < RULES.callReach && canHit(state, p.seat, o))
      out.hits.push({ victim: o, by: p.seat, how: "slap", ...away(p, o), distance: d });
  }
}

function dash(state: State, p: Player, out: Out): void {
  p.dashTap = 0;
  p.dash = RULES.dashTime;
  p.dashRest = RULES.dashRest;
  p.pushed = 0;
  p.vx = Math.cos(p.dir) * RULES.dashSpeed;
  p.vy = Math.sin(p.dir) * RULES.dashSpeed;
  p.stats.dashes++;
  out.emit({ type: "dash", seat: p.seat, x: p.x, y: p.y });
  if (!p.powers.includes("twin") || p.twinRest > 0) return;
  p.twinRest = RULES.twinRest;
  // She runs on the other way, so that one of the two is wrong.
  const turn = rand(state.rng) < 0.5 ? 1.2 : -1.2;
  state.twins.push({ id: state.nextId++, seat: p.seat, x: p.x, y: p.y, dir: p.dir + turn, left: RULES.twinTime });
}

export const canHit = (state: Readonly<State>, by: number, o: Player): boolean =>
  o.status === "up" && o.safe === 0 && rivals(state, by, o.seat);

function away(from: Spot, to: Spot): { dx: number; dy: number } {
  const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { dx: (to.x - from.x) / d, dy: (to.y - from.y) / d };
}

/** Players do not stand in each other. A dash pushes. Works from one moment for everyone, so no seat goes first. */
export function separate(state: State, out: Out): void {
  const { players } = state;
  const moves = players.map(() => ({ x: 0, y: 0, by: -1, vx: 0, vy: 0, stops: false }));
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i] as Player;
      const b = players[j] as Player;
      if (a.status !== "up" || b.status !== "up") continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d >= RULES.body * 2) continue;
      const turn = rand(state.rng) * Math.PI * 2;
      const nx = d > 0.001 ? (b.x - a.x) / d : Math.cos(turn);
      const ny = d > 0.001 ? (b.y - a.y) / d : Math.sin(turn);
      const apart = (RULES.body * 2 - d) / 2;
      const ma = moves[i] as (typeof moves)[0];
      const mb = moves[j] as (typeof moves)[0];
      ma.x -= nx * apart;
      ma.y -= ny * apart;
      mb.x += nx * apart;
      mb.y += ny * apart;
      if (!rivals(state, a.seat, b.seat) || state.phase !== "fight") continue;
      if (a.dash > 0 && b.safe === 0) {
        Object.assign(mb, { by: a.seat, vx: nx, vy: ny });
        ma.stops = true;
      }
      if (b.dash > 0 && a.safe === 0) {
        Object.assign(ma, { by: b.seat, vx: -nx, vy: -ny });
        mb.stops = true;
      }
    }
  }
  const island = islandOf(state);
  players.forEach((p, i) => {
    const m = moves[i] as (typeof moves)[0];
    if (m.x === 0 && m.y === 0) return;
    const from = { x: p.x, y: p.y };
    p.x += m.x;
    p.y += m.y;
    pushOut(island, p, RULES.body);
    if (m.by < 0) keepOn(state, p, from);
    // The one who pushes stops there, and does not follow into the water.
    if (m.stops) {
      p.dash = 0;
      p.vx *= 0.2;
      p.vy *= 0.2;
    }
    if (m.by < 0 || p.pushed > 0) return;
    p.vx = m.vx * RULES.pushSpeed;
    p.vy = m.vy * RULES.pushSpeed;
    p.dash = 0;
    p.pushed = RULES.pushTime;
    p.pushBy = m.by;
    p.pushFor = RULES.pushCredit;
    find(state, m.by).stats.pushes++;
    out.emit({ type: "push", seat: m.by, x: p.x, y: p.y, buzz: [p.seat] });
  });
}

/** Slippers fly, turn round, meet each other and come home. */
export function fly(state: State, out: Out): void {
  const island = islandOf(state);
  const gone = new Set<Slipper>();
  for (const s of state.slippers) {
    const owner = find(state, s.seat);
    if (s.fuse > 0) {
      s.fuse = count(s.fuse);
      if (s.fuse === 0) blast(state, s, out);
    }
    if (s.state === "floor") {
      if (owner.status !== "up") gone.add(s);
      else if (s.fuse === 0 && Math.hypot(owner.x - s.x, owner.y - s.y) < RULES.pickReach) {
        gone.add(s);
        out.emit({ type: "catch", seat: s.seat, x: s.x, y: s.y });
      }
      continue;
    }
    if (s.state === "home") {
      if (owner.status !== "up") {
        gone.add(s);
        continue;
      }
      const dx = owner.x - s.x;
      const dy = owner.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d < RULES.catchReach) {
        gone.add(s);
        out.emit({ type: "catch", seat: s.seat, x: s.x, y: s.y });
        continue;
      }
      s.dx = dx / d;
      s.dy = dy / d;
      s.x += s.dx * RULES.homeSpeed * STEP;
      s.y += s.dy * RULES.homeSpeed * STEP;
      continue;
    }
    const go = RULES.throwSpeed * STEP;
    const x = s.x + s.dx * go;
    const y = s.y + s.dy * go;
    if (!s.ghost && stopsSlipper(island, x, y)) {
      if (land(state, s, out)) gone.add(s);
      continue;
    }
    s.x = x;
    s.y = y;
    s.flown += go;
    if (s.fire || s.ice) drip(state, s, go);
    const range = owner.powers.includes("string") && s.flown > RULES.range && s.flown < RULES.stringRange;
    if (s.flown < RULES.range || (range && isHeld(state, s))) continue;
    if (s.extra) gone.add(s);
    else s.state = "home";
  }
  meet(state, gone, out);
  if (gone.size > 0) state.slippers = state.slippers.filter((s) => !gone.has(s));
}

/** True while its owner bends its flight. She stands still for as long as she holds the button. */
const isHeld = (state: Readonly<State>, s: Slipper): boolean => state.held[s.seat] === true;

/** It hit something. Returns true when it is gone for good. */
export function land(state: State, s: Slipper, out: Out): boolean {
  if (s.extra) {
    if (s.boom) blast(state, s, out);
    return true;
  }
  if (s.boom) {
    s.boom = false;
    s.fuse = RULES.blastFuse;
  }
  s.state = "floor";
  s.flown = 0;
  out.emit({ type: "drop", seat: s.seat, x: s.x, y: s.y });
  return false;
}

function meet(state: State, gone: Set<Slipper>, out: Out): void {
  const { slippers } = state;
  const hit = new Set<Slipper>();
  for (let i = 0; i < slippers.length; i++) {
    for (let j = i + 1; j < slippers.length; j++) {
      const a = slippers[i] as Slipper;
      const b = slippers[j] as Slipper;
      if (a.state === "floor" || b.state === "floor" || gone.has(a) || gone.has(b)) continue;
      if (Math.abs(a.x - b.x) > 0.95 || Math.hypot(a.x - b.x, a.y - b.y) > 0.95) continue;
      if (!rivals(state, a.seat, b.seat)) continue;
      hit.add(a).add(b);
      out.emit({ type: "clash", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
  for (const s of hit) if (land(state, s, out)) gone.add(s);
}

function drip(state: State, s: Slipper, go: number): void {
  s.drip -= go;
  if (s.drip > 0) return;
  s.drip = s.ice ? RULES.iceEvery : RULES.fireEvery;
  const lay = (kind: Patch["kind"], left: number) =>
    state.patches.push({ id: state.nextId++, kind, seat: s.seat, x: s.x, y: s.y, left });
  const island = islandOf(state);
  if (s.ice && (isSea(island, s.x, s.y) || holds(state, s.x, s.y))) lay("ice", RULES.iceTime);
  if (s.fire && holds(state, s.x, s.y)) lay("fire", RULES.fireTime);
  if (state.patches.length > MOST_PATCHES) state.patches.splice(0, state.patches.length - MOST_PATCHES);
}

/** The pressure cooker. It spares nobody but the own team. */
export function blast(state: State, s: Slipper, out: Out): void {
  s.boom = false;
  s.fuse = 0;
  out.emit({ type: "blast", seat: s.seat, x: s.x, y: s.y });
  for (const o of state.players) {
    const own = o.seat === s.seat;
    const d = Math.hypot(o.x - s.x, o.y - s.y);
    if (d > RULES.blastRadius || o.status !== "up" || o.safe > 0 || (!own && !rivals(state, s.seat, o.seat))) continue;
    out.hits.push({ victim: o, by: own ? -1 : s.seat, how: "blast", ...away(s, o), distance: d });
  }
  state.twins = state.twins.filter((t) => Math.hypot(t.x - s.x, t.y - s.y) > RULES.blastRadius);
  if (state.hunters.includes(s.seat))
    state.props = state.props.filter((o) => Math.hypot(o.x - s.x, o.y - s.y) > RULES.blastRadius);
}

/** What slippers, hands and fire touch now. */
export function touch(state: State, out: Out): void {
  const gone = new Set<Slipper>();
  for (const s of state.slippers) {
    if (s.state === "floor") continue;
    for (const o of state.players) {
      if (!canHit(state, s.seat, o)) continue;
      const d = Math.hypot(o.x - s.x, o.y - s.y);
      if (d > (o.hidden ? RULES.propRadius : RULES.radius) + RULES.slipperRadius) continue;
      out.hits.push({
        victim: o,
        by: s.seat,
        how: s.state === "home" ? "back" : "slipper",
        dx: s.dx,
        dy: s.dy,
        distance: d,
        slipper: s,
      });
    }
    const twin = state.twins.find((t) => rivals(state, s.seat, t.seat) && Math.hypot(t.x - s.x, t.y - s.y) < 1.2);
    if (twin) popTwin(state, twin.id, out);
    const prop = state.hunters.includes(s.seat)
      ? state.props.find((o) => Math.hypot(o.x - s.x, o.y - s.y) < RULES.propRadius + RULES.slipperRadius)
      : undefined;
    if (prop) smash(state, prop.id, out);
    if ((twin || prop) && land(state, s, out)) gone.add(s);
  }
  if (gone.size > 0) state.slippers = state.slippers.filter((s) => !gone.has(s));

  for (const p of state.players) {
    if (p.slap === 0 || p.status !== "up") continue;
    const reaches = (at: Spot) => {
      const d = Math.hypot(at.x - p.x, at.y - p.y);
      return (
        d < RULES.slapReach &&
        (d < 1 || Math.abs(angleTo(p.dir, Math.atan2(at.y - p.y, at.x - p.x))) < RULES.slapWide) &&
        sees(islandOf(state), p.x, p.y, at.x, at.y)
      );
    };
    for (const o of state.players) {
      if (!canHit(state, p.seat, o) || !reaches(o)) continue;
      const distance = Math.hypot(o.x - p.x, o.y - p.y);
      out.hits.push({ victim: o, by: p.seat, how: "slap", ...away(p, o), distance });
    }
    for (const t of [...state.twins]) if (rivals(state, p.seat, t.seat) && reaches(t)) popTwin(state, t.id, out);
    if (state.hunters.includes(p.seat)) for (const o of [...state.props]) if (reaches(o)) smash(state, o.id, out);
    const swatted = state.slippers.filter((s) => s.state !== "floor" && rivals(state, p.seat, s.seat) && reaches(s));
    for (const s of swatted) {
      out.emit({ type: "clash", x: s.x, y: s.y });
      if (land(state, s, out)) state.slippers = state.slippers.filter((o) => o !== s);
    }
  }

  for (const f of state.patches) {
    if (f.kind !== "fire") continue;
    for (const o of state.players) {
      if (!canHit(state, f.seat, o) || o.dash > 0) continue;
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < RULES.fireRadius + 0.35)
        out.hits.push({ victim: o, by: f.seat, how: "fire", ...away(f, o), distance: d + 1 });
    }
  }
}

function popTwin(state: State, id: number, out: Out): void {
  const t = state.twins.find((o) => o.id === id);
  if (!t) return;
  state.twins = state.twins.filter((o) => o !== t);
  out.emit({ type: "pop", seat: t.seat, x: t.x, y: t.y });
}

function smash(state: State, id: number, out: Out): void {
  const o = state.props.find((prop) => prop.id === id);
  if (!o) return;
  state.props = state.props.filter((prop) => prop !== o);
  out.emit({ type: "smash", x: o.x, y: o.y, z: o.guise });
}

export function age(state: State): void {
  for (const f of state.patches) f.left -= STEP;
  if (state.patches.some((f) => f.left <= 0)) state.patches = state.patches.filter((f) => f.left > 0);
  const island = islandOf(state);
  for (const t of state.twins) {
    t.left -= STEP;
    const x = t.x + Math.cos(t.dir) * RULES.walk * STEP;
    const y = t.y + Math.sin(t.dir) * RULES.walk * STEP;
    const at = { x, y };
    pushOut(island, at, RULES.body);
    // At a wall or the water she turns.
    if (!holds(state, at.x, at.y) || Math.hypot(at.x - x, at.y - y) > 0.05) t.dir += 2.3;
    else Object.assign(t, at);
  }
  if (state.twins.some((t) => t.left <= 0)) state.twins = state.twins.filter((t) => t.left > 0);
}
