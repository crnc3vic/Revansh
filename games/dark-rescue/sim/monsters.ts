import { angleTo, type Emit, randInt, STEP } from "@gamerr/kit";
import { scareGoat } from "./goat.ts";
import { far, inLift, knockDown, openDoors, type Player, type State, standing } from "./index.ts";
import { shining } from "./light.ts";
import { cellOf, type Mine, nextCell, type Spot, sees, spotOf, wayTo } from "./mine.ts";
import { RULES } from "./rules.ts";

/** Walks a round and hunts what it sees. */
export interface Badger extends Spot {
  round: number;
  leg: number;
  face: number;
  vx: number;
  vy: number;
  mode: "walk" | "chase" | "search" | "look" | "rest";
  time: number;
  /** Seconds that it has been staring at somebody. */
  notice: number;
  prey: number;
  goalX: number;
  goalY: number;
}

/** Blind. Digs under the rock towards noise and comes up there. */
export interface Mole extends Spot {
  vx: number;
  vy: number;
  mode: "dig" | "warn" | "up";
  time: number;
  goalX: number;
  goalY: number;
  /** The seat that made the noise, or -1. */
  bait: number;
}

/** Harmless, but sits on lit lamps. */
export interface Moth extends Spot {
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  mode: "fly" | "sit" | "away";
  time: number;
  item: number;
}

export function moveMonsters(state: State, m: Mine, emit: Emit): void {
  const open = openDoors(state);
  for (const b of state.badgers) badger(state, m, open, b, emit);
  for (const mole of state.moles) dig(state, m, mole, emit);
  for (const moth of state.moths) flutter(state, moth, emit);
}

/** Whether a badger could see this place now. */
export function inSight(state: Readonly<State>, m: Mine, open: number, b: Readonly<Badger>, p: Spot): boolean {
  const { lit, dark, half } = RULES.badger;
  const d = far(b, p);
  if (d > lit) return false;
  const bright = beamOn(state, p);
  if (d > (bright ? lit : dark)) return false;
  if (d > 0.9 && Math.abs(angleTo(b.face, Math.atan2(p.y - b.y, p.x - b.x))) > half) return false;
  return sees(m, open, b, p);
}

/** In the beam of a lamp, or carrying a burning one. The own candle does not give anyone away. */
function beamOn(state: Readonly<State>, p: Spot): boolean {
  return state.items.some((item) => {
    if (!shining(item)) return false;
    const d = far(item, p);
    if (d < 0.7) return true;
    return d < RULES.beam && Math.abs(angleTo(item.face, Math.atan2(p.y - item.y, p.x - item.x))) < RULES.beamHalf;
  });
}

function badger(state: State, m: Mine, open: number, b: Badger, emit: Emit): void {
  const R = RULES.badger;
  b.vx = b.vy = 0;
  b.time += STEP;
  if (b.mode === "rest") {
    if (b.time > R.rests) change(b, "walk");
    return;
  }
  // The lift is lit, and badgers keep out of it.
  const targets = state.players.filter((p) => standing(p) && p.safe === 0 && !p.pull && !inLift(m, p));
  const visible = targets.filter((p) => inSight(state, m, open, b, p));
  if (b.mode === "chase") {
    const prey = targets.find((p) => p.seat === b.prey);
    if (prey && visible.includes(prey)) {
      b.time = 0;
      b.goalX = prey.x;
      b.goalY = prey.y;
    } else if (b.time > R.loses || !prey) {
      change(b, "search");
    } else {
      // It still guesses where you went.
      b.goalX = prey.x;
      b.goalY = prey.y;
    }
  } else {
    const nearest = visible.reduce<Player | null>((a, p) => (!a || far(b, p) < far(b, a) ? p : a), null);
    b.notice = nearest ? b.notice + STEP : Math.max(0, b.notice - STEP * 0.5);
    if (nearest) {
      if (b.notice <= STEP * 1.5) emit({ type: "hm", x: b.x, z: b.y });
      b.face += angleTo(b.face, Math.atan2(nearest.y - b.y, nearest.x - b.x)) * 0.12;
      if (b.notice >= R.notice) {
        change(b, "chase");
        b.prey = nearest.seat;
        b.goalX = nearest.x;
        b.goalY = nearest.y;
        emit({ type: "chase", x: b.x, z: b.y, seat: nearest.seat, buzz: [nearest.seat] });
      } else if (b.mode === "walk") return;
    }
    // A badger that has just begun a chase does not turn round for a bell.
    for (const noise of nearest && b.time === 0 ? [] : state.noises) {
      if (!noise.loud) continue;
      const steps = wayTo(m, cellOf(noise), open)[cellOf(b)] as number;
      if (steps < 0 || steps > R.hears) continue;
      change(b, "search");
      b.goalX = noise.x;
      b.goalY = noise.y;
    }
  }
  if (b.mode === "look") {
    b.face += Math.sin(b.time * 4) * 0.03;
    if (b.time > R.looks) change(b, "walk");
  } else if (b.mode === "walk") {
    const round = m.rounds[b.round] as Spot[];
    const goal = round[b.leg] as Spot;
    if (far(b, goal) < 0.1) b.leg = (b.leg + 1) % round.length;
    if (!stride(m, open, b, goal, R.walk)) b.leg = (b.leg + 1) % round.length;
  } else {
    const goal = { x: b.goalX, y: b.goalY };
    const arrived = !stride(m, open, b, goal, R.chase * (b.mode === "chase" ? 1 : 0.7)) || far(b, goal) < 0.25;
    if (arrived && b.mode === "search") change(b, "look");
  }
  for (const p of targets) {
    if (far(b, p) >= R.grab) continue;
    knockDown(state, p, "badger", emit);
    change(b, "rest");
    return;
  }
  if (far(b, state.goat) < R.grab + 0.1 && state.goat.mode === "free") {
    scareGoat(state, emit);
    change(b, "rest");
  }
}

function change(b: Badger, mode: Badger["mode"]): void {
  b.mode = mode;
  b.time = 0;
  b.notice = 0;
}

/** One step along the way. Returns false when there is none. */
function stride(m: Mine, open: number, b: Badger, goal: Spot, speed: number): boolean {
  const here = cellOf(b);
  const way = wayTo(m, cellOf(goal), open);
  if ((way[here] as number) < 0) return false;
  const next = nextCell(way, here);
  const to = next === here ? goal : spotOf(next);
  const d = far(to, b);
  if (d < 1e-3) return true;
  const pace = Math.min(speed, d / STEP);
  b.vx = ((to.x - b.x) / d) * pace;
  b.vy = ((to.y - b.y) / d) * pace;
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;
  b.face += angleTo(b.face, Math.atan2(b.vy, b.vx)) * 0.16;
  return true;
}

function dig(state: State, m: Mine, mole: Mole, emit: Emit): void {
  const R = RULES.mole;
  mole.time += STEP;
  mole.vx = mole.vy = 0;
  if (mole.mode === "up") {
    if (mole.time > R.rests) Object.assign(mole, { mode: "dig", time: 0, bait: -1, goalX: mole.x, goalY: mole.y });
    return;
  }
  if (mole.mode === "warn") {
    if (mole.time < R.warn) return;
    mole.mode = "up";
    mole.time = 0;
    emit({ type: "mole", x: mole.x, z: mole.y });
    for (const p of state.players) if (far(p, mole) < R.hits && !inLift(m, p)) knockDown(state, p, "mole", emit);
    if (far(state.goat, mole) < R.hits) scareGoat(state, emit);
    return;
  }
  // The newest noise in earshot counts. Louder ones reach farther.
  let heard: (typeof state.noises)[number] | null = null;
  for (const noise of state.noises)
    if (far(noise, mole) < noise.radius + 1.5 && (!heard || noise.radius > heard.radius)) heard = noise;
  if (heard && !inLift(m, heard)) {
    if (mole.bait === -1) emit({ type: "rumble", x: mole.x, z: mole.y });
    mole.goalX = Math.round(heard.x);
    mole.goalY = Math.round(heard.y);
    mole.bait = heard.seat < 0 ? -2 : heard.seat;
  }
  const hunting = mole.bait !== -1;
  const d = far(mole, { x: mole.goalX, y: mole.goalY });
  if (d < 0.12) {
    if (hunting) {
      mole.mode = "warn";
      mole.time = 0;
      emit({ type: "warn", x: mole.x, z: mole.y });
    } else {
      // Pokes about near where it is.
      const reach = m.zone.length;
      for (let n = 0; n < 6; n++) {
        const i = randInt(state.rng, reach);
        if ((m.zone[i] as number) < 1 || far(spotOf(i), mole) > 6) continue;
        const spot = spotOf(i);
        mole.goalX = spot.x;
        mole.goalY = spot.y;
        break;
      }
    }
    return;
  }
  const pace = Math.min(hunting ? R.digs : R.wander, d / STEP);
  mole.vx = ((mole.goalX - mole.x) / d) * pace;
  mole.vy = ((mole.goalY - mole.y) / d) * pace;
  mole.x += mole.vx * STEP;
  mole.y += mole.vy * STEP;
}

function flutter(state: State, moth: Moth, emit: Emit): void {
  const R = RULES.moth;
  moth.time += STEP;
  moth.vx = moth.vy = 0;
  const scared = state.noises.some((n) => n.loud && far(n, moth) < RULES.whistle.moth);
  if (scared && moth.mode !== "away") {
    const item = state.items[moth.item];
    if (moth.mode === "sit" && item) item.covered = 0;
    moth.mode = "away";
    moth.time = 0;
    moth.item = -1;
    emit({ type: "mothFlees", x: moth.x, z: moth.y });
  }
  let goal: Spot = { x: moth.homeX, y: moth.homeY };
  if (moth.mode === "away") {
    if (moth.time > R.away) moth.mode = "fly";
  } else if (moth.mode === "sit") {
    const item = state.items[moth.item];
    if (!item || item.covered === 0) {
      moth.mode = "away";
      moth.time = 0;
    } else {
      moth.x = item.x;
      moth.y = item.y;
      return;
    }
  } else {
    let least: number = R.sees;
    moth.item = -1;
    state.items.forEach((item, n) => {
      if (!shining(item) || far(item, moth) >= least) return;
      least = far(item, moth);
      moth.item = n;
      goal = item;
    });
    const item = state.items[moth.item];
    if (item && least < 0.3) {
      moth.mode = "sit";
      moth.time = 0;
      item.covered = R.sits;
      emit({ type: "mothSits", x: moth.x, z: moth.y, ...(item.holder >= 0 ? { buzz: [item.holder] } : {}) });
      return;
    }
  }
  const d = far(moth, goal);
  if (d < 0.05) return;
  const pace = Math.min(R.fly * (moth.mode === "away" ? 2 : 1), d / STEP);
  moth.vx = ((goal.x - moth.x) / d) * pace;
  moth.vy = ((goal.y - moth.y) / d) * pace;
  moth.x += moth.vx * STEP;
  moth.y += moth.vy * STEP;
}
