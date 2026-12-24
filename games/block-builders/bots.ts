import { type Input, input, mix, type Rng, rand, type Skill } from "@gamerr/kit";
import {
  aim,
  type Crab,
  held,
  type Kind,
  mapOf,
  needs,
  type Plot,
  ready,
  rectOf,
  STAGE,
  type State,
  type Thing,
  target,
  wants,
} from "./sim/index.ts";
import { gap } from "./sim/maps.ts";
import { distance, type Goal, wayTo } from "./sim/paths.ts";
import { RULES } from "./sim/rules.ts";

/** `dreams` is the share of time in which a bot stands around, `danger` how often it looks out for trouble. */
const SKILL = {
  easy: { pace: 0.82, dreams: 0.22, throws: 0.15, dashes: 0, danger: 0.6 },
  normal: { pace: 0.86, dreams: 0.17, throws: 0.4, dashes: 0.006, danger: 0.75 },
  hard: { pace: 1, dreams: 0.03, throws: 0.9, dashes: 0.02, danger: 1 },
} as const;

interface Task {
  goal: Goal;
  /** Added to the walking distance. Lower is more urgent. */
  cost: number;
  /** How many crabs it can use. */
  room: number;
  /** Hold A when there. Otherwise one tap. */
  work: boolean;
}

export function bot(s: Readonly<State>, me: Readonly<Crab>, skill: Skill, rng: Rng): Input {
  if (s.phase !== "work") return input({});
  const how = SKILL[skill];
  const mine = s.plots.findIndex(
    (p) => p.owner === me.seat && !p.told && p.stage >= STAGE.roof && p.stage < STAGE.done,
  );
  // It says the wish out loud, after a moment.
  const actions =
    mine >= 0 && rand(rng) < 0.01 ? [{ type: "choice" as const, id: "tell", value: mine }] : ([] as Input["actions"]);
  if (me.stun > 0) return input({ actions });
  const beat = Math.floor(s.now / 1.5);
  if (mix(s.families.length * 97 + s.day, me.seat, beat, s.map) < how.dreams) return input({ actions });
  const load = held(s, me);
  const plan = load ? unload(s, me, load, how.throws, beat) : pickTask(s, me, how.danger);
  if (!plan) return input({ actions, pressedA: load !== undefined && load.kind !== "beam" && rand(rng) < 0.02 });
  if ("toss" in plan) return input({ actions, ...stick(plan.toss, 0.3), pressedB: rand(rng) < 0.2 });
  const way = wayTo(mapOf(s), me.x, me.z, plan.goal);
  const there = at(me, plan.goal);
  if (there) {
    const face = { x: plan.goal.x - me.x, z: plan.goal.z - me.z };
    const size = Math.hypot(face.x, face.z) || 1;
    const turn = stick({ x: face.x / size, z: face.z / size }, 0.25);
    if (plan.work) return input({ actions, ...turn, a: true });
    // Two stands can be in reach. Move on until the right one is marked.
    const mark = load ? null : target(s, me);
    if (mark?.kind === "stand" && plan.goal !== mark.stand && "w" in plan.goal)
      return input({ actions, ...stick({ x: Math.sign(face.x), z: Math.sign(face.z) * 0.2 }, 0.5) });
    return input({ actions, ...turn, pressedA: rand(rng) < 0.18 });
  }
  if (!way) return input({ actions });
  return input({ actions, ...stick(way, how.pace), pressedB: !load && rand(rng) < how.dashes });
}

const stick = (way: { x: number; z: number }, pace: number) => ({ x: way.x * pace, y: -way.z * pace });

const at = (me: Readonly<Crab>, goal: Goal): boolean =>
  "w" in goal ? gap(goal, me.x, me.z) < RULES.reach - 0.1 : Math.hypot(goal.x - me.x, goal.z - me.z) < 1.5;

/** Where a load should go. */
function unload(
  s: Readonly<State>,
  me: Readonly<Crab>,
  t: Readonly<Thing>,
  throws: number,
  beat: number,
): Task | { toss: { x: number; z: number } } | null {
  const m = mapOf(s);
  const to = (goal: Goal): Task => ({ goal, cost: 0, room: 1, work: false });
  if (t.kind === "goat" || t.kind === "rock") {
    // Away with it: over the edge, or just away from the houses.
    const way = wayTo(m, me.x, me.z, { x: m.pier, z: -6.5 });
    return me.z < -5 || !way ? { toss: { x: 0, z: -1 } } : to({ x: m.pier, z: -6.5 });
  }
  if (t.kind === "log") {
    if (!s.saw.log) return to(m.saw);
    return at(me, m.saw) ? null : to(m.saw);
  }
  const others = (p: Plot) =>
    s.things.filter((o) => o !== t && o.kind === t.kind && o.by.length > 0 && !knownWrong(s, me, p, o)).length;
  let best: Plot | null = null;
  let least = Infinity;
  for (const p of s.plots) {
    if (t.kind === "bucket" ? p.fire < 0 : !takes(p, t.kind)) continue;
    if (t.kind === "door" && knownWrong(s, me, p, t)) continue;
    const open = wants(p, t.kind) || t.kind === "bucket";
    const d = distance(m, me.x, me.z, rectOf(s, p)) + (open ? 0 : 25) + (open && others(p) > 2 ? 3 : 0);
    if (d < least) {
      least = d;
      best = p;
    }
  }
  if (!best) return at(me, { x: me.x, z: me.z }) ? null : null;
  const r = rectOf(s, best);
  if (t.kind !== "beam" && least > 3.5 && mix(me.seat, beat, s.day) < throws) {
    const way = aim(s, me, t.kind);
    if (way.plot >= 0) return { toss: { x: Math.cos(me.angle), z: Math.sin(me.angle) } };
  }
  return to(r);
}

const takes = (p: Readonly<Plot>, kind: Kind): boolean =>
  wants(p, kind) || (kind === "door" && p.stage === STAGE.roof) || (kind === "tiles" && p.stage === STAGE.frame);

/** A bot knows its own family's wish, and those that were said out loud. */
const knows = (me: Readonly<Crab>, p: Readonly<Plot>): boolean => p.told || p.owner === me.seat;
const knownWrong = (_: Readonly<State>, me: Readonly<Crab>, p: Readonly<Plot>, t: Readonly<Thing>): boolean =>
  t.kind === "door" && (!knows(me, p) || p.sign !== t.sign);

/** Shares the open jobs among all crabs that do something, and returns this crab's part. */
function pickTask(s: Readonly<State>, me: Readonly<Crab>, danger: number): Task | null {
  const m = mapOf(s);
  const tasks = openTasks(s, me, danger);
  const crew = s.crabs.filter((c) => c === me || (c.hold < 0 && c.stun <= 0 && c.idle < 5));
  const pairs: { c: Readonly<Crab>; t: Task; d: number }[] = [];
  for (const t of tasks)
    for (const c of crew) {
      const far = distance(m, c.x, c.z, t.goal);
      if (far < 1e5) pairs.push({ c, t, d: far + t.cost });
    }
  pairs.sort((a, b) => a.d - b.d);
  const busy = new Set<Readonly<Crab>>();
  const used = new Map<Task, number>();
  for (const { c, t } of pairs) {
    if (busy.has(c) || (used.get(t) ?? 0) >= t.room) continue;
    if (c === me) return t;
    busy.add(c);
    used.set(t, (used.get(t) ?? 0) + 1);
  }
  return null;
}

function openTasks(s: Readonly<State>, me: Readonly<Crab>, danger: number): Task[] {
  const m = mapOf(s);
  const tasks: Task[] = [];
  const add = (goal: Goal, cost: number, room = 1, work = false) => tasks.push({ goal, cost, room, work });
  const loose = s.things.filter((t) => t.by.length === 0 && !t.fly);
  const inAir = s.things.filter((t) => t.fly);
  const carried = s.things.filter((t) => t.by.length > 0);
  const stand = (kind: Kind, sign = -1) => m.stands.find((o) => o.gives === kind && o.sign === sign)!;
  const alert = mix(s.day, Math.floor(s.now / 3), me.seat) < danger;

  for (const p of s.plots) {
    if (ready(p)) add(rectOf(s, p), -7, 2, true);
    if (p.stage === STAGE.rubble) add(rectOf(s, p), -2);
  }
  if (s.saw.log) add(m.saw, -5, 1, true);
  if (alert) {
    for (const p of s.pipes) add({ x: p.x, z: p.z }, 3, 1, true);
    const fires = s.plots.filter((p) => p.fire >= 0).length;
    const buckets = carried.filter((t) => t.kind === "bucket").length + inAir.filter((t) => t.kind === "bucket").length;
    for (let i = buckets; i < fires; i++) add(stand("bucket"), -14);
    for (const t of loose) if (t.goat && t.goat.leaving < 0) add({ x: t.x, z: t.z }, 1);
  }
  for (const t of carried)
    if (t.kind === "beam" && t.by.length === 1 && s.crabs[t.by[0]!] !== me) add({ x: farEnd(t).x, z: farEnd(t).z }, -3);

  // What the houses still need, minus what is on its way.
  for (const kind of ["stone", "tiles"] as const) {
    let open = 0;
    let soon = 0;
    for (const p of s.plots) {
      const n = needs(p);
      if (n?.kind === kind) open += n.count - p.have;
      if (kind === "tiles" && p.stage === STAGE.frame && p.have > 0) soon += 1;
    }
    open -= [...carried, ...inAir].filter((t) => t.kind === kind).length;
    for (const t of loose) {
      if (t.kind !== kind || open <= 0) continue;
      add({ x: t.x, z: t.z }, -1);
      open--;
    }
    if (open > 0) add(stand(kind), 0, open);
    if (soon > 0 && open <= 0) add(stand(kind), 9, soon);
  }
  // Beams come from logs, and the saw takes a while. So start while the walls go up.
  let beams = 0;
  for (const p of s.plots) if (p.stage <= STAGE.walls || (p.stage === STAGE.frame && p.have === 0)) beams++;
  const now = s.plots.filter((p) => p.stage === STAGE.frame && p.have === 0).length;
  const have = s.things.filter((t) => t.kind === "beam").length;
  const logs = s.things.filter((t) => t.kind === "log").length + (s.saw.log ? 1 : 0);
  let lift = now - carried.filter((t) => t.kind === "beam").length;
  for (const t of loose) {
    if (t.kind === "beam" && lift > 0) {
      add({ x: t.x, z: t.z }, -3, 2);
      lift--;
    }
    if (t.kind === "log" && !s.saw.log) add({ x: t.x, z: t.z }, 0);
  }
  if (have + logs < Math.min(beams, now + 1) && logs < 1) add(stand("log"), now > have ? -4 : 2);

  for (const p of s.plots) {
    if (!knows(me, p) || (p.stage !== STAGE.door && !(p.stage === STAGE.roof && ready(p)))) continue;
    if ([...carried, ...inAir].some((t) => t.kind === "door" && t.sign === p.sign)) continue;
    const near = loose.find((t) => t.kind === "door" && t.sign === p.sign);
    add(near ? { x: near.x, z: near.z } : stand("door", p.sign), -2);
  }
  // Nobody stands around: help with what is being built.
  if (tasks.length === 0) for (const p of s.plots) if (p.stage < STAGE.done) add(rectOf(s, p), 20, 8, true);
  return tasks;
}

function farEnd(t: Readonly<Thing>): { x: number; z: number } {
  return {
    x: t.x + Math.cos(t.angle) * RULES.beamLength * 0.5,
    z: t.z + Math.sin(t.angle) * RULES.beamLength * 0.5,
  };
}
