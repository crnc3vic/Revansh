import { clamp, type Input, input, mix, type Rng, rand, type Skill, STEP } from "@gamerr/kit";
import { type Body, moveBody } from "./sim/body.ts";
import { danger, layout, type Player, roomOf, type State } from "./sim/index.ts";
import {
  AIM,
  bodyOf,
  cellAt,
  cellsOf,
  fits,
  HELPERS,
  KINDS,
  type Kind,
  type Placed,
  sizeOf,
  sweepOf,
} from "./sim/pieces.ts";
import { touches } from "./sim/rooms.ts";
import { clearOf, findRoute, type Leg, placeAt, type Route, startOf, trail } from "./sim/route.ts";
import { WIDE } from "./sim/rules.ts";

interface Habits {
  /** Seconds before it reacts to something new. */
  react: number;
  /** Share of jumps that go wrong. */
  slip: number;
  /** How often it looks before it leaps. */
  look: number;
  /** Speed of the hand while building, 0 to 1. */
  hand: number;
}

const HABITS: Record<Skill, Habits> = {
  easy: { react: 0.75, slip: 0.32, look: 0.15, hand: 0.45 },
  normal: { react: 0.62, slip: 0.26, look: 0.25, hand: 0.53 },
  hard: { react: 0.4, slip: 0.15, look: 0.5, hand: 0.68 },
};

/** What a bot has worked out. It follows from the state alone and is only kept to save time. */
interface Thoughts {
  stamp: number;
  phase: string;
  search: Generator<undefined, Route> | null;
  route: Route | null;
  plans: Map<number, Plan>;
}

interface Plan {
  round: number;
  spots: Placed[];
  /** Checks whether the way stays open with the first spot. */
  check: Generator<undefined, Route> | null;
  tried: number;
  sure: boolean;
}

const minds = new WeakMap<Readonly<State>, Thoughts>();

function think(state: Readonly<State>): Thoughts {
  let t = minds.get(state);
  if (!t) {
    t = { stamp: -1, phase: "", search: null, route: null, plans: new Map() };
    minds.set(state, t);
  }
  // While others build, the room changes all the time. The way from before is good enough for a plan.
  if (t.stamp !== state.stamp && (state.phase !== "place" || !t.route)) {
    t.stamp = state.stamp;
    t.route = null;
    t.search = findRoute(roomOf(state), state.pieces, layout(state).cells, state.pull);
  }
  if (t.search) {
    for (let i = 0; i < 2 || state.phase === "race"; i++) {
      const next = t.search.next();
      if (!next.done) continue;
      t.route = next.value;
      t.search = null;
      break;
    }
  }
  return t;
}

/** Plays for one seat. It sees only what everyone sees on the TV. */
export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = state.players.find((p) => p.seat === seat);
  if (!me) return input({});
  const h = HABITS[skill];
  const thoughts = think(state);
  switch (state.phase) {
    case "pick":
      return me.holds ? input({}) : choose(state, me, h, rng);
    case "place":
      return me.done ? input({}) : build(state, me, h, rng, thoughts);
    case "race":
      return me.status === "home"
        ? input({ pressedA: rand(rng) < 0.02 })
        : thoughts.route
          ? run(state, me, h, rng, thoughts.route)
          : input({});
    default:
      return input({});
  }
}

const mood = (state: Readonly<State>, me: Readonly<Player>, ...salt: number[]) =>
  mix(state.seed, me.seat + 1, state.round, ...salt);

/** Moves the hand to a point and slows down on arrival. */
function handTo(me: Readonly<Player>, x: number, y: number, h: Habits): { x: number; y: number } {
  const [dx, dy] = [x - me.cx, y - me.cy];
  const far = Math.hypot(dx, dy);
  if (far < 0.05) return { x: 0, y: 0 };
  const pace = clamp(far / 3, 0.35, 1) * h.hand;
  return { x: (dx / far) * pace, y: (dy / far) * pace };
}

function choose(state: Readonly<State>, me: Readonly<Player>, h: Habits, rng: Rng): Input {
  if (state.times.pick - state.clock < h.react + 0.4 + mood(state, me, 1)) return input({});
  let best = -1;
  let most = -1;
  state.offers.forEach((o, i) => {
    if (o.by >= 0) return;
    const helps = HELPERS.includes(o.kind) || o.kind === "scissors";
    const wants = state.verdict === "hard" ? (helps ? 1 : 0) : state.verdict === "easy" ? (helps ? 0 : 1) : 0.4;
    const value = mood(state, me, 2, i) + wants * 0.6;
    if (value > most) [best, most] = [i, value];
  });
  const o = state.offers[best];
  if (!o) return input({});
  const far = Math.hypot(o.x - me.cx, o.y - me.cy);
  return input({ ...handTo(me, o.x, o.y, h), pressedA: far < 1 && rand(rng) < 0.2 });
}

/** Things that no planned way leads through. */
const blocks = (kind: Kind) => KINDS[kind].solid || kind === "cactus" || kind === "iron";

function build(state: Readonly<State>, me: Readonly<Player>, h: Habits, rng: Rng, thoughts: Thoughts): Input {
  if (!thoughts.route || !me.holds) return input({});
  const room = roomOf(state);
  let plan = thoughts.plans.get(me.seat);
  if (plan?.round !== state.round) {
    plan = {
      round: state.round,
      spots: ideas(state, me, me.holds, thoughts.route),
      check: null,
      tried: 0,
      sure: false,
    };
    thoughts.plans.set(me.seat, plan);
  }
  // Somebody else may have built there meanwhile.
  while (plan.spots[0] && !fits(room, state.pieces, plan.spots[0])) {
    plan.spots.shift();
    plan.check = null;
    plan.sure = false;
  }
  const spot = plan.spots[0];
  if (!spot) return input({ ...handTo(me, WIDE / 2, 11, h), pressedA: me.fits && rand(rng) < 0.05 });
  if (!plan.sure && (!blocks(spot.kind) || clearOf(thoughts.route, room, bodyOf(spot)))) plan.sure = true;
  if (!plan.sure) {
    // A room that nobody can finish gives no points, so good builders make sure.
    if (!plan.check) {
      const all = [...state.pieces, { ...spot, id: 0, owner: me.seat, round: state.round, caught: 0 }];
      plan.check = findRoute(room, all, cellsOf(room, all), state.pull);
    }
    for (let i = 0; i < 2; i++) {
      const next = plan.check.next();
      if (!next.done) continue;
      plan.check = null;
      if (next.value.best.has(startOf(room)) || plan.tried >= 3) plan.sure = true;
      else {
        plan.tried++;
        plan.spots.shift();
      }
      break;
    }
  }
  const [w, hh] = sizeOf(spot.kind, spot.turn);
  const turned = me.turn === spot.turn;
  const there = me.gx === spot.x && me.gy === spot.y;
  return input({
    ...handTo(me, spot.x + w / 2, spot.y + hh / 2, h),
    pressedB: !turned && rand(rng) < 0.06 / h.react,
    pressedA: turned && there && me.fits && plan.sure && rand(rng) < 0.04 / h.react,
  });
}

/** Places for this thing, the best first: hazards on the way that everyone takes, help beside it. */
function ideas(state: Readonly<State>, me: Readonly<Player>, kind: Kind, route: Route): Placed[] {
  const room = roomOf(state);
  const { cells } = layout(state);
  const way = trail(route, room);
  const out: (Placed & { value: number })[] = [];
  const m = (k: number, salt: number) => mood(state, me, 10 + salt, k);
  if (kind === "scissors") {
    for (const p of state.pieces) {
      const onWay = way.filter(([x, y]) => touches(sweepOf(p), [x - 1, y - 1, 3, 3])).length;
      const [x, y] = bodyOf(p);
      out.push({
        kind,
        x,
        y,
        turn: 0,
        value: onWay * (KINDS[p.kind].hurts ? 1 : 0.3) + p.caught * 3 + (p.owner === me.seat ? -4 : 0) + m(p.id, 1),
      });
    }
  } else {
    // Without a way, build where the gap is: anywhere in the middle.
    const spots =
      way.length > 6 ? way.slice(4, -3) : Array.from({ length: 12 }, (_, i): [number, number] => [8 + i, 3 + (i % 5)]);
    for (let k = 0; k < 24; k++) {
      const [x, y] = spots[Math.floor(m(k, 2) * spots.length)] as [number, number];
      const turn = Math.floor(m(k, 3) * KINDS[kind].turns);
      const near = Math.floor(m(k, 4) * 3);
      let spot: Placed;
      switch (kind) {
        case "cactus": {
          let floor = y;
          while (floor > 0 && cellAt(cells, x, floor - 1) === 0) floor--;
          spot = { kind, turn: 0, x, y: floor === 0 ? y : floor };
          break;
        }
        case "iron":
          spot = { kind, turn: 0, x, y: Math.min(12, y + 3 + near) };
          break;
        case "pegs": {
          const [dx, dy] = AIM[turn] as readonly [number, number];
          const away = 4 + near * 2;
          spot = { kind, turn, x: x - dx * away, y: y - dy * away };
          break;
        }
        case "dryer":
          spot = { kind, turn: state.flip ? 0 : 1, x: x + (state.flip ? -near : near), y };
          break;
        case "board":
        case "shelf":
        case "cushion":
          spot = { kind, turn: kind === "cushion" ? 0 : turn, x: x - 1, y: Math.max(0, y - 2 - (near % 2)) };
          break;
        case "basket":
          spot = { kind, turn: 0, x, y: Math.max(0, y - 2) };
          break;
        default:
          spot = { kind, turn, x, y: y + near };
      }
      if (fits(room, state.pieces, spot)) out.push({ ...spot, value: m(k, 5) });
    }
  }
  return out.sort((a, b) => b.value - a.value).map(({ value: _, ...spot }) => spot);
}

function run(state: Readonly<State>, me: Readonly<Player>, h: Habits, rng: Rng, route: Route): Input {
  const b = me.body;
  const goal = roomOf(state).drawer[0] + 1;
  const home = Math.sign(goal - b.x) || 1;
  if (me.away > 0) return input({});
  if (me.status === "limp") return input({ x: home, pressedA: rand(rng) < 0.06, a: true });
  if (state.time < h.react * (0.5 + mood(state, me, 3))) return input({});
  if (b.ground) return stand(state, me, h, rng, route, home);

  const leg = route.best.get(placeAt(b.fromX, b.fromY));
  const n = Math.round(b.air / STEP);
  if (!leg?.jump || n >= leg.path.length) {
    // Off the plan: go for the nearest floor on the way, and kick off walls.
    return input({ x: home, a: b.vy > 0, pressedA: b.wall !== 0 && b.vy < 0 && rand(rng) < 0.2 });
  }
  const wrong = mood(state, me, 4, leg.from) < h.slip;
  const error = b.x - (leg.path[n] as number) + (wrong ? (mood(state, me, 5, leg.from) - 0.5) * 5 : 0);
  const button = leg.button[n] as number;
  return input({
    x: clamp((leg.stick[n] as number) - error * 1.6, -1, 1),
    a: button > 0,
    pressedA: button === 2,
  });
}

function stand(state: Readonly<State>, me: Readonly<Player>, h: Habits, rng: Rng, route: Route, home: number): Input {
  const b = me.body;
  const here = placeAt(b.x, b.y);
  const leg = route.best.get(here) ?? route.best.get(here - 1) ?? route.best.get(here + 1);
  // On something that the plan does not know, such as a pulley shelf.
  if (!leg) return input({ x: home, pressedA: rand(rng) < 0.05, a: true });
  const looks = mood(state, me, 6, leg.from, Math.floor(state.time * 2)) < h.look;
  if (looks && threatened(state, b, leg)) {
    // Something is about to come through here, so step back or wait.
    const stay = !hurtsSoon(state, b, 0.35);
    return input({ x: stay ? 0 : -leg.dir });
  }
  if (!leg.jump) return input({ x: leg.dir });
  const off = b.x - (leg.from % 100) / 2;
  if (Math.abs(off) > 0.22 || b.vx * leg.dir < -1) return input({ x: clamp(-off * 2.4, -1, 1) || 0.2 * leg.dir });
  return input({ x: leg.dir, a: true, pressedA: true });
}

function hurtsSoon(state: Readonly<State>, b: Readonly<Body>, seconds: number): boolean {
  for (let t = 0; t <= seconds; t += 0.07) if (danger(state, b, state.time + t)) return true;
  return false;
}

/** Goes through the leg in its head and looks for something that will be in the way. */
function threatened(state: Readonly<State>, b: Readonly<Body>, leg: Readonly<Leg>): boolean {
  const ghost: Body = { ...b };
  const steps = leg.jump ? leg.path.length : 16;
  if (!leg.jump) {
    const { cells } = layout(state);
    for (let n = 0; n < steps; n++) {
      moveBody(ghost, cells, [], leg.dir, false, false);
      if (n % 3 === 0 && danger(state, ghost, state.time + n * STEP)) return true;
    }
    return false;
  }
  for (let n = 0; n < steps; n += 3) {
    ghost.x = leg.path[n] as number;
    ghost.y = leg.high[n] as number;
    if (danger(state, ghost, state.time + n * STEP)) return true;
  }
  return false;
}
