import { type Emit, STEP } from "@gamerr/kit";
import { far, inLift, openDoors, type State, slide, standing, steam } from "./index.ts";
import { cellOf, DOOR, type Mine, nextCell, type Spot, spotOf, VENT, wayTo } from "./mine.ts";
import { RULES } from "./rules.ts";

const G = RULES.goat;

/** The goat follows whoever is near or has called, but never sets a hoof into the dark. */
export function moveGoat(state: State, m: Mine, emit: Emit): void {
  const { goat } = state;
  goat.vx = goat.vy = 0;
  goat.safe = Math.max(0, goat.safe - STEP);
  if (goat.mode === "home") return;
  if (goat.mode === "tied") {
    const hand = state.players.find((p) => standing(p) && far(p, goat) < 1.2);
    goat.untied = hand ? goat.untied + STEP : Math.max(0, goat.untied - STEP);
    if (hand && goat.untied >= G.untie) {
      goat.mode = "free";
      goat.caller = hand.seat;
      goat.called = 2;
      emit({ type: "free", seat: hand.seat, x: goat.x, z: goat.y, buzz: state.players.map((p) => p.seat) });
    }
    return;
  }
  if (inLift(m, goat)) {
    goat.mode = "home";
    goat.follows = -1;
    return;
  }
  const open = openDoors(state);
  if (goat.mode === "bolt") {
    goat.bolt -= STEP;
    head(state, m, wayTo(m, cellOf(m.pen), open), G.bolt);
    if (goat.bolt <= 0 || far(goat, m.pen) < 0.5) goat.mode = "free";
    return;
  }
  goat.called = Math.max(0, goat.called - STEP);
  goat.bleat = Math.max(0, goat.bleat - STEP);
  const goal = attraction(state, m, open);
  goat.follows = goal.seat;
  const here = cellOf(goat);
  const lit = (state.light[here] as number) > 0.12;
  goat.scared = lit ? Math.max(0, goat.scared - STEP * 3) : goat.scared + STEP;
  if (goat.scared > G.brave && goat.bleat === 0) {
    goat.bleat = G.brave;
    state.noises.push({ x: goat.x, y: goat.y, radius: G.noise, seat: -1, loud: false });
    emit({ type: "bleat", x: goat.x, z: goat.y, power: 0.7 });
  }
  if (!goal.way) return;
  const steps = goal.way[here] as number;
  if (steps < 0 || (goal.seat >= 0 && goal.near < G.near)) return;
  const next = nextCell(goal.way, here);
  const bright = state.light[next] as number;
  if (bright <= 0.12 && m.kind[next] !== DOOR) return;
  // Goats have sense: they cross only when the steam has just gone.
  if (m.kind[next] === VENT && m.kind[here] !== VENT && steam(state, next) !== -1) return;
  head(state, m, goal.way, steps > 2 || bright > 0.6 ? G.trot : G.walk, goal.spot);
  const leader = state.players.find((p) => p.seat === goal.seat);
  if (leader) leader.stats.led += STEP;
}

interface Goal {
  way: Int16Array | null;
  seat: number;
  spot: Spot;
  near: number;
}

/** A ringing bell first, then the lift when it is near, then whoever whistled, then the nearest person. */
function attraction(state: Readonly<State>, m: Mine, open: number): Goal {
  const { goat } = state;
  const here = cellOf(goat);
  for (const item of state.items) {
    if (item.rings === 0) continue;
    const way = wayTo(m, cellOf(item), open);
    const steps = way[here] as number;
    if (steps > 0 && steps <= G.hears) return { way, seat: -1, spot: item, near: 99 };
  }
  const toLift = wayTo(m, cellOf(m.home), open);
  if ((toLift[here] as number) >= 0 && (toLift[here] as number) <= RULES.liftCalls)
    return { way: toLift, seat: -1, spot: m.home, near: 99 };
  let best: Goal = { way: null, seat: -1, spot: goat, near: 0 };
  let least = 7;
  for (const p of state.players) {
    if (!standing(p)) continue;
    const way = wayTo(m, cellOf(p), open);
    const steps = way[here] as number;
    if (steps < 0) continue;
    const called = goat.called > 0 && goat.caller === p.seat;
    // The one it already follows counts as a little nearer, so that it does not dither.
    const cost = called ? -1 : steps + far(goat, p) * 0.1 - (goat.follows === p.seat ? 1.5 : 0);
    if (cost >= least || (!called && steps > 6)) continue;
    least = cost;
    best = { way, seat: p.seat, spot: p, near: far(goat, p) };
  }
  return best;
}

function head(state: State, m: Mine, way: Int16Array, speed: number, end?: Spot): void {
  const { goat } = state;
  const here = cellOf(goat);
  const next = nextCell(way, here);
  const to = next === here ? (end ?? goat) : spotOf(next);
  const d = far(to, goat);
  if (d < 0.05) return;
  const pace = Math.min(speed, d / STEP);
  goat.vx = ((to.x - goat.x) / d) * pace;
  goat.vy = ((to.y - goat.y) / d) * pace;
  goat.face = Math.atan2(goat.vy, goat.vx);
  slide(state, m, goat, goat.vx * STEP, goat.vy * STEP);
}

/** A monster got to the goat: it runs back towards its pen. */
export function scareGoat(state: State, emit: Emit): void {
  const { goat } = state;
  if (goat.mode !== "free" || goat.safe > 0) return;
  goat.mode = "bolt";
  goat.bolt = G.boltSeconds;
  goat.safe = G.boltSeconds + 2;
  goat.called = 0;
  goat.scared = 0;
  emit({ type: "bolt", x: goat.x, z: goat.y, power: 1 });
}
