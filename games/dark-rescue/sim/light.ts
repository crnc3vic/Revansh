import { angleTo } from "@gamerr/kit";
import { type Item, openDoors, type State } from "./index.ts";
import { at, COLS, type Mine, ROCK, ROWS, type Spot, sees } from "./mine.ts";
import { RULES } from "./rules.ts";

export const shining = (item: Readonly<Item>) => item.kind === "lamp" && item.on && item.covered === 0 && !item.fly;

/** Works out how bright every square is, and remembers what has been seen. */
export function shine(state: State, m: Mine): void {
  const { light, seen } = state;
  const open = openDoors(state);
  light.fill(0);
  spread(m, open, light, m.home, RULES.liftGlow, 0, Math.PI);
  for (const p of state.players) spread(m, open, light, p, RULES.glow, 0, Math.PI);
  for (const item of state.items)
    if (shining(item)) spread(m, open, light, item, RULES.beam, item.face, RULES.beamHalf);
  for (let i = 0; i < light.length; i++) {
    if ((light[i] as number) < 0.12 || seen[i] === 1) continue;
    seen[i] = 1;
    const finder = state.players.find((p) => Math.hypot(p.x - (i % COLS), p.y - Math.floor(i / COLS)) < RULES.beam);
    if (finder) finder.stats.found++;
  }
}

function spread(m: Mine, open: number, light: number[], from: Spot, radius: number, face: number, half: number): void {
  const x0 = Math.max(0, Math.floor(from.x - radius));
  const x1 = Math.min(COLS - 1, Math.ceil(from.x + radius));
  const y0 = Math.max(0, Math.floor(from.y - radius));
  const y1 = Math.min(ROWS - 1, Math.ceil(from.y + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = at(x, y);
      if (m.kind[i] === ROCK) continue;
      const d = Math.hypot(x - from.x, y - from.y);
      const bright = Math.min(1, 1.5 * (1 - d / (radius + 0.5)));
      if (bright <= (light[i] as number)) continue;
      // Near the lamp the beam is wider than its angle, as a square is wider than a line.
      if (half < Math.PI && d > 0.8 && Math.abs(angleTo(face, Math.atan2(y - from.y, x - from.x))) > half + 0.35 / d)
        continue;
      if (sees(m, open, from, { x, y })) light[i] = bright;
    }
  }
}
