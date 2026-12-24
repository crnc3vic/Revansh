import type { Vector3 } from "three";
import { type Road, sample } from "../sim/roads.ts";

/** Turns a place on the road (way, distance to the right, height) into a point in the world. */
export function place(road: Road, s: number, d: number, h: number, out: Vector3): Vector3 {
  const a = sample(road.angle, s);
  return out.set(sample(road.x, s) - Math.sin(a) * d, sample(road.y, s) + h, sample(road.z, s) + Math.cos(a) * d);
}
