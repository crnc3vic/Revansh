import { angleTo, clamp, type Input, input, mix, NO_INPUT, type Rng, rand, type Skill } from "@gamerr/kit";
import { type Car, type State, trackOf } from "./sim/index.ts";
import { ROAD_HALF } from "./sim/tracks.ts";

const SKILL = {
  easy: { wander: 1, wobble: 0.9, looks: 4, drifts: false },
  normal: { wander: 0.93, wobble: 0.73, looks: 4.5, drifts: false },
  hard: { wander: 0.68, wobble: 0.4, looks: 5.5, drifts: true },
} as const;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const car = state.cars.find((c) => c.seat === seat) as Car;
  if (state.phase !== "race" || car.place > 0) return NO_INPUT;
  const track = trackOf(state);
  const { wander, wobble, looks, drifts } = SKILL[skill];
  const speed = Math.hypot(car.vx, car.vz);
  const ahead = Math.round(looks + speed * 0.22);
  const target = (car.at + ahead) % track.length;
  const angle = track.angle[target] as number;
  const bend = angleTo(track.angle[car.at] as number, track.angle[(car.at + ahead + 8) % track.length] as number);

  // Each bot likes its own line and changes it every few seconds. Everyone cuts corners a little.
  const mood = mix(state.rng.s, seat, Math.floor(state.clock / 2.5)) * 2 - 1;
  let side = mood * wander * ROAD_HALF * 0.8 + clamp(bend, -1, 1) * ROAD_HALF * 0.5;
  for (const other of state.cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dz = other.z - car.z;
    const front = dx * Math.cos(car.angle) + dz * Math.sin(car.angle);
    const across = dz * Math.cos(car.angle) - dx * Math.sin(car.angle);
    if (front > 0 && front < 5 && Math.abs(across) < 2.2) side -= Math.sign(across || 1) * 2;
  }
  side = clamp(side, -ROAD_HALF + 1.2, ROAD_HALF - 1.2);
  const tx = (track.x[target] as number) - Math.sin(angle) * side;
  const tz = (track.z[target] as number) + Math.cos(angle) * side;
  const turn = angleTo(car.angle, Math.atan2(tz - car.z, tx - car.x));
  const x = clamp(turn * 2.4 + (rand(rng) - 0.5) * wobble, -1, 1);
  // Keep holding a drift until the road straightens.
  const a =
    drifts && (car.drifting ? Math.abs(bend) > 0.35 && car.charge < 1 : Math.abs(bend) > 0.95 && Math.abs(turn) > 0.2);
  return input({ x, a });
}
