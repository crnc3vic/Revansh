/**
 * What happens to gnomes. Every function reads the whole lawn first and then changes it, so that the order of
 * the gnomes in the list never decides anything.
 */
import { type Emit, mix } from "@gamerr/kit";
import { passable } from "./garden.ts";
import { distance, grid } from "./grid.ts";
import type { Gnome, State } from "./index.ts";
import { BUILDS, RULES, WATER } from "./rules.ts";

const out = (g: Gnome) => g.at < 0;
export const gnomeAt = (state: Readonly<State>, cell: number): Gnome | undefined =>
  state.gnomes.find((g) => g.at === cell);

/** The same for every rival, but different every time. Settles what the rules leave open. */
const lot = (state: Readonly<State>, a: number, b: number) => mix(state.salt, state.round, a, b);

/** May this gnome be sent to this cell? Rivals may stand there now, because they may leave. */
export function canReach(state: Readonly<State>, gnome: Gnome, cell: number): boolean {
  if (cell === gnome.at) return true;
  const { radius, ground } = state.garden;
  if (!passable(ground[cell])) return false;
  const far = distance(grid(radius), gnome.at, cell);
  if (far > BUILDS[gnome.kind].move) return false;
  return gnome.kind === "frog" || far === 1 || between(state, gnome.at, cell).length > 0;
}

/** Cells on the way to a cell two steps away. A hedge ends a walk. */
function between(state: Readonly<State>, from: number, to: number): number[] {
  const { radius, ground } = state.garden;
  const { next } = grid(radius);
  return (next[from] as readonly number[]).filter(
    (c) => c >= 0 && ground[c] === "lawn" && (next[to] as readonly number[]).includes(c),
  );
}

/** The cells a gnome walks through. A frog leaps, so it only has its landing. */
export function route(state: Readonly<State>, gnome: Gnome, to: number): number[] {
  if (to === gnome.at) return [];
  if (gnome.kind === "frog" || distance(grid(state.garden.radius), gnome.at, to) === 1) return [to];
  const ways = between(state, gnome.at, to);
  const cost = (c: number) => (gnomeAt(state, c) ? 1 : 0) + lot(state, gnome.seat, c) * 0.5;
  ways.sort((a, b) => cost(a) - cost(b));
  return ways[0] === undefined ? [] : [ways[0], to];
}

/** One step for everyone. Frogs leap in the last one. */
export function walk(state: State, last: boolean, emit: Emit): void {
  const movers = state.gnomes.filter((g) => !out(g) && g.path.length > 0 && (g.kind !== "frog" || last));
  /** Whoever is stopped by a rival gives up. Behind a friend, or a frog that has yet to leap, it waits. */
  const stopped = new Map<Gnome, "rival" | "wait">();
  const going = (g: Gnome) => (movers.includes(g) && !stopped.has(g) ? (g.path[0] as number) : g.at);

  for (const cell of new Set(movers.map((g) => g.path[0] as number))) {
    const wanting = movers.filter((g) => g.path[0] === cell);
    // Gnomes of one player let each other pass.
    const teams = [...new Set(wanting.map((g) => g.seat))].map((seat) => {
      const own = wanting.filter((g) => g.seat === seat);
      own.sort((a, b) => BUILDS[b.kind].weight - BUILDS[a.kind].weight || a.slot - b.slot);
      for (const g of own.slice(1)) stopped.set(g, "wait");
      return own[0] as Gnome;
    });
    const most = Math.max(...teams.map((g) => BUILDS[g.kind].weight));
    const strong = teams.filter((g) => BUILDS[g.kind].weight === most);
    for (const g of teams) if (strong.length > 1 || g !== strong[0]) stopped.set(g, "rival");
  }
  for (let changed = true; changed; ) {
    changed = false;
    const now = movers.filter((g) => !stopped.has(g));
    const fails = now.flatMap((g): [Gnome, "rival" | "wait"][] => {
      const cell = g.path[0] as number;
      const there = gnomeAt(state, cell);
      if (!there) return [];
      const stays = going(there) === cell;
      const swaps = going(there) === g.at && there.seat !== g.seat;
      const waits = there.seat === g.seat || (there.kind === "frog" && there.path.length > 0 && !last);
      return stays || swaps ? [[g, waits ? "wait" : "rival"]] : [];
    });
    for (const [g, why] of fails) {
      stopped.set(g, why);
      changed = true;
    }
  }
  for (const g of movers) {
    const why = stopped.get(g);
    if (why === undefined) {
      g.at = g.path.shift() as number;
      emit({ type: g.kind === "frog" ? "leap" : "step", seat: g.seat, x: g.at, z: g.id });
    } else if (why === "rival") {
      g.bumped = g.path[0] as number;
      g.bumps++;
      g.path = [];
      emit({ type: "bump", seat: g.seat, x: g.at, y: g.bumped, z: g.id, buzz: [g.seat] });
    }
  }
}

export interface Jet {
  gnome: number;
  target: number;
  from: number;
  /** Where the target stood. */
  to: number;
  direction: number;
}

/** What each hose would hit from where it stands now. The nearest gnome in a line stops the water. */
export function jets(state: Readonly<State>): Jet[] {
  return state.gnomes.flatMap((g) => {
    if (out(g) || g.kind !== "hose") return [];
    const all = Array.from({ length: 6 }, (_, direction) => aim(state, g, g.at, direction)).filter((j) => j !== null);
    all.sort((a, b) => b.value - a.value);
    return all[0] ? [all[0].jet] : [];
  });
}

/** Water prefers to push someone into a pond, then off a bed, then against something. */
export function aim(
  state: Readonly<State>,
  gnome: Gnome,
  from: number,
  direction: number,
): { jet: Jet; value: number } | null {
  const { radius, ground, beds } = state.garden;
  const { next } = grid(radius);
  let cell = from;
  for (let i = 0; i < WATER; i++) {
    cell = next[cell]?.[direction] ?? -1;
    if (cell < 0 || ground[cell] === "stone") return null;
    const there = gnomeAt(state, cell);
    if (!there || there === gnome) continue;
    if (there.seat === gnome.seat) return null;
    const behind = next[cell]?.[direction] ?? -1;
    const pond = ground[behind] === "pond";
    const slam = behind < 0 || ground[behind] === "stone" || gnomeAt(state, behind) !== undefined;
    const value =
      (pond ? 100 : 0) +
      (beds.some((b) => b.cell === cell) ? 40 : 0) +
      (slam ? 20 : 0) +
      (10 - there.health) +
      lot(state, gnome.id, there.id) * 0.5;
    return { jet: { gnome: gnome.id, target: there.id, from, to: cell, direction }, value };
  }
  return null;
}

export function spray(state: State, emit: Emit): void {
  const all = jets(state);
  const { radius, ground } = state.garden;
  const { next } = grid(radius);
  const goal = new Map<Gnome, number>();
  for (const j of all) {
    const target = state.gnomes[j.target] as Gnome;
    credit(target, (state.gnomes[j.gnome] as Gnome).seat);
    const to = next[j.to]?.[j.direction] ?? -1;
    // Water from two directions holds a gnome in place.
    goal.set(target, goal.has(target) && goal.get(target) !== to ? -1 : to);
    emit({ type: "spray", seat: (state.gnomes[j.gnome] as Gnome).seat, x: j.from, y: j.to, z: j.gnome });
  }
  const held = new Set<Gnome>();
  for (let changed = true; changed; ) {
    changed = false;
    const fails = [...goal].filter(([g, to]) => {
      if (held.has(g)) return false;
      if (to < 0 || ground[to] === "stone") return true;
      if (ground[to] === "pond") return false;
      const there = gnomeAt(state, to);
      if (there && (!goal.has(there) || held.has(there) || goal.get(there) === g.at)) return true;
      return [...goal].some(([o, c]) => o !== g && c === to && !held.has(o));
    });
    for (const [g] of fails) {
      held.add(g);
      changed = true;
    }
  }
  for (const [g, to] of goal) {
    if (held.has(g)) {
      g.health -= RULES.slam;
      emit({ type: "slam", seat: g.seat, x: g.at, z: g.id, buzz: [g.seat] });
      continue;
    }
    g.at = to;
    g.wet = ground[to] === "pond";
    if (g.wet) emit({ type: "splash", seat: g.seat, x: to, z: g.id, buzz: [g.seat] });
  }
  clear(state, emit);
}

export interface Blow {
  gnome: number;
  target: number;
  damage: number;
}

/** What a gnome does to a rival from a distance, or 0. */
export function damage(state: Readonly<State>, gnome: Gnome, from: number, to: number): number {
  const far = distance(grid(state.garden.radius), from, to);
  const base = BUILDS[gnome.kind].damage[far - 1] ?? 0;
  return far > 1 && state.garden.ground[to] === "hedge" ? Math.max(0, base - RULES.hedge) : base;
}

/** Everybody hits the weakest rival in reach, then one on a bed, then one next door. */
export function blows(state: Readonly<State>): Blow[] {
  const { radius, beds } = state.garden;
  return state.gnomes.flatMap((g) => {
    if (out(g)) return [];
    let best: Blow | null = null;
    let most = Number.NEGATIVE_INFINITY;
    for (const o of state.gnomes) {
      if (out(o) || o.seat === g.seat) continue;
      const hurt = damage(state, g, g.at, o.at);
      if (hurt === 0) continue;
      const value =
        -o.health * 10 +
        (beds.some((b) => b.cell === o.at) ? 5 : 0) -
        distance(grid(radius), g.at, o.at) +
        lot(state, g.id, o.id) * 0.5;
      if (value > most) {
        most = value;
        best = { gnome: g.id, target: o.id, damage: hurt };
      }
    }
    return best ? [best] : [];
  });
}

/** Two attackers on opposite sides. */
function isPincer(state: Readonly<State>, target: Gnome, all: readonly Blow[]): boolean {
  const around = grid(state.garden.radius).next[target.at] as readonly number[];
  const from = new Set(all.filter((b) => b.target === target.id).map((b) => (state.gnomes[b.gnome] as Gnome).at));
  return [0, 1, 2].some((d) => from.has(around[d] as number) && from.has(around[d + 3] as number));
}

export function strike(state: State, emit: Emit): void {
  const all = blows(state);
  const caught = state.gnomes.filter((g) => !out(g) && isPincer(state, g, all));
  for (const { gnome, target, damage } of all) {
    const from = state.gnomes[gnome] as Gnome;
    const to = state.gnomes[target] as Gnome;
    to.health -= damage;
    credit(to, from.seat);
    emit({
      type: "hit",
      seat: from.seat,
      x: from.at,
      y: to.at,
      z: from.id,
      power: damage / 3,
      text: from.kind,
      buzz: [to.seat],
    });
  }
  for (const g of caught) {
    g.health -= RULES.pincer;
    emit({ type: "pincer", seat: g.seat, x: g.at });
  }
  clear(state, emit);
}

const credit = (g: Gnome, seat: number) => {
  if (!g.hurtBy.includes(seat)) g.hurtBy.push(seat);
};

/** Takes knocked out gnomes off the lawn, and pays everyone who had a hand in it this round. */
function clear(state: State, emit: Emit): void {
  for (const g of state.gnomes) {
    if (out(g) || (g.health > 0 && !g.wet)) continue;
    emit({
      type: "knockout",
      seat: g.seat,
      x: g.at,
      z: g.id,
      text: g.wet ? "pond" : "hit",
      buzz: [g.seat, ...g.hurtBy],
    });
    for (const seat of g.hurtBy) {
      const p = state.players.find((o) => o.seat === seat);
      if (!p) continue;
      p.score += RULES.knockout;
      p.gain += RULES.knockout;
      p.knockouts++;
      if (g.wet) p.splashes++;
      if (p.secret?.mark === g.seat) p.secret.count++;
      emit({ type: "points", seat, x: g.at, power: RULES.knockout });
    }
    const owner = state.players.find((o) => o.seat === g.seat);
    if (owner) owner.lost++;
    g.at = -1;
    g.path = [];
  }
}
