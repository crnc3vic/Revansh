import { far, inLift, openDoors, type Player, type State, standing } from "./index.ts";
import { shining } from "./light.ts";
import { ALL_OPEN, cellOf, type Mine, type Spot, spotOf, wayTo } from "./mine.ts";

/** What somebody should do now, so that the crew gets on. Bots do it. People do what they like, and it adapts. */
export interface Duty extends Spot {
  do: "wait" | "go" | "hold" | "help" | "take" | "lead" | "light";
}

/**
 * Shares out the work. Everything follows from what stands where, so it needs no memory:
 * the fallen first, then doors, then the goat.
 */
export function assignDuties(state: State, m: Mine): void {
  const free = state.players.filter((p) => standing(p) && !p.pull);
  const zone = (p: Spot) => Math.max(0, m.zone[cellOf(p)] as number);
  const open = openDoors(state);
  const give = (p: Player, duty: Duty) => {
    p.duty = duty;
    free.splice(free.indexOf(p), 1);
  };
  /** The free one with the shortest way to a place, through doors that are open. */
  const nearest = (to: Spot, from: readonly Player[] = free): Player | null => {
    const way = wayTo(m, cellOf(to), open);
    let best: Player | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const p of from) {
      const steps = way[cellOf(p)] as number;
      if (steps < 0 || steps + far(p, to) * 0.01 >= least) continue;
      least = steps + far(p, to) * 0.01;
      best = p;
    }
    return best;
  };

  const { goat } = state;
  const tied = goat.mode === "tied";
  const home = goat.mode === "home";
  const goatZone = zone(goat);

  // Who still has to pass which door? Door n leads from zone n to zone n + 1.
  const holders: Player[] = [];
  // Out again, the deepest door comes first, because the goat is behind it.
  let summoned = -1;
  const order = m.doors.map((_, n) => (tied ? n : m.doors.length - 1 - n));
  order.forEach((n) => {
    const outside = state.players.filter((p) => standing(p) && zone(p) === n);
    const inside = state.players.filter((p) => standing(p) && zone(p) === n + 1);
    const deeper = state.players.filter((p) => zone(p) > n);
    const needed = tied
      ? // On the way in somebody has to get through, and one stays to hold the door.
        !deeper.some(standing) || (inside.length === 1 && n + 1 < goatZone && deeper.length === 1)
      : deeper.length > 0 || goatZone > n || (summoned >= 0 && summoned <= n);
    // With nobody to walk through, there is no point in holding it.
    const pointless = tied && deeper.length === 0 && outside.length < 2;
    if (!needed || pointless) return;
    const bell = m.doors[n]?.plates.some((k) => {
      const plate = m.plates[k] as Mine["plates"][number];
      return state.items.some((i) => i.kind === "bell" && i.holder < 0 && far(i, spotOf(plate.i)) < 0.62);
    });
    if (bell) return;
    // From outside if possible, because whoever holds from inside has to be let out later.
    const sides = tied && deeper.some(standing) ? [n + 1] : [n, n + 1];
    for (const side of sides) {
      if (!tied && side === n + 1 && inside.length < 2) {
        // One alone behind a door cannot hold it and lead the goat as well: somebody comes back in.
        const caller = free.filter((p) => zone(p) < n).sort((a, b) => zone(b) - zone(a) || a.seat - b.seat)[0];
        const plate = m.doors[n]?.plates.map((k) => spotOf((m.plates[k] as Mine["plates"][number]).i));
        const outer = plate?.find((s) => zone(s) === n);
        if (caller && outer) {
          summoned = zone(caller);
          give(caller, { do: "go", ...outer });
          return;
        }
      }
      const plates = (m.doors[n]?.plates ?? [])
        .map((k) => spotOf((m.plates[k] as Mine["plates"][number]).i))
        .filter((s) => zone(s) === side);
      const crew = free.filter((p) => zone(p) === side);
      if (plates.length === 0 || crew.length === 0) continue;
      let pick: { p: Player; s: Spot; far: number } | null = null;
      for (const s of plates) {
        for (const p of crew) {
          // Whoever leads the goat keeps leading it, if anybody else can hold.
          const cost = far(p, s) + (goat.follows === p.seat && crew.length > 1 ? 50 : 0);
          if (!pick || cost < pick.far) pick = { p, s, far: cost };
        }
      }
      if (!pick) continue;
      holders.push(pick.p);
      give(pick.p, { do: "hold", ...pick.s });
      return;
    }
  });

  for (const p of state.players) {
    if (standing(p)) continue;
    const helper = nearest(p);
    if (helper) give(helper, { do: "help", x: p.x, y: p.y });
  }
  // Nobody else is left to help: a door can wait.
  for (const p of state.players) {
    if (standing(p) || state.players.some((q) => q.duty.do === "help" && standing(q) && far(q.duty, p) < 0.5)) continue;
    const helper = nearest(p, holders);
    if (helper) helper.duty = { do: "help", x: p.x, y: p.y };
  }

  // Lamps near by. People get a head start.
  if (state.clock > 4 && !home) {
    for (const item of state.items) {
      if (item.kind !== "lamp" || item.holder >= 0 || item.fly) continue;
      const p = nearest(
        item,
        free.filter((q) => q.item < 0),
      );
      if (p && far(p, item) < 6 && zone(p) === zone(item)) give(p, { do: "take", x: item.x, y: item.y });
    }
  }

  if (tied || home) {
    const goal = tied ? m.pen : m.home;
    for (const p of [...free]) give(p, { do: "go", x: goal.x, y: goal.y });
    return;
  }
  // The goat needs one in front. Whoever has a lamp walks behind it and lights the way.
  const near = free.filter((p) => zone(p) === goatZone);
  const lit = (p: Player) => state.items.some((i) => i.holder === p.seat && shining(i));
  const leader =
    near.find((p) => p.seat === goat.follows && !inLift(m, p)) ??
    nearest(
      goat,
      near.filter((p) => !lit(p)),
    ) ??
    nearest(goat, near) ??
    nearest(goat);
  if (leader) give(leader, { do: "lead", x: m.home.x, y: m.home.y });
  for (const p of [...free]) {
    const helps = lit(p) && zone(p) === goatZone && far(p, goat) < 9;
    if (helps) give(p, { do: "light", x: goat.x, y: goat.y });
    else give(p, { do: "go", x: m.home.x, y: m.home.y });
  }
}

/** How many steps away something is when every door is open. */
export const stepsApart = (m: Mine, a: Spot, b: Spot) => wayTo(m, cellOf(b), ALL_OPEN)[cellOf(a)] as number;
