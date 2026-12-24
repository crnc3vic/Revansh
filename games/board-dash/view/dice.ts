import { damp } from "@gamerr/kit";
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { State } from "../sim/index.ts";
import { merge, tint } from "./shapes.ts";

const SIZE = 0.92;
const Y = new Vector3(0, 1, 0);
/** The side with each value. Opposite sides add up to seven. */
const SIDES = [
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, -1],
  [0, -1, 0],
].map(([x, y, z]) => new Vector3(x, y, z));
const SPOTS: [number, number][][] = [
  [[0, 0]],
  [
    [-1, -1],
    [1, 1],
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
  ],
  [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [0, 0],
  ],
  [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, 0],
    [1, 0],
  ],
];

function dieShape() {
  const parts = [tint(new RoundedBoxGeometry(SIZE, SIZE, SIZE, 2, 0.14), "#f6ecd4")];
  const turn = new Quaternion();
  SIDES.forEach((side, i) => {
    turn.setFromUnitVectors(Y, side);
    for (const [a, b] of SPOTS[i] as [number, number][]) {
      const spot = new CylinderGeometry(0.095, 0.095, 0.02, 10).translate(a * 0.24, SIZE / 2, b * 0.24);
      parts.push(tint(spot.applyQuaternion(turn), "#1c3d46"));
    }
  });
  return merge(parts);
}

/** Clay dice that fall onto the leaves in the pond. */
export class Dice {
  readonly group = new Group();
  private readonly dice: Mesh[];
  private readonly leaves: Mesh[];
  private readonly tumble = new Quaternion();
  private readonly axis = new Vector3();
  private readonly lean = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.28);

  constructor() {
    const shape = dieShape();
    const clay = new MeshStandardMaterial({ vertexColors: true, roughness: 0.3 });
    const leaf = new CylinderGeometry(0.72, 0.68, 0.05, 28, 1, false, 0.25, Math.PI * 2 - 0.5);
    const green = new MeshStandardMaterial({ color: "#3f7d58", roughness: 0.5 });
    this.dice = Array.from({ length: 5 }, () => {
      const die = new Mesh(shape, clay);
      die.castShadow = true;
      return die;
    });
    this.leaves = this.dice.map((_, i) => {
      const mesh = new Mesh(leaf, green);
      mesh.receiveShadow = true;
      mesh.rotation.y = i * 1.9;
      return mesh;
    });
    this.group.add(...this.leaves, ...this.dice);
  }

  /** x of a die on the pond. */
  place(i: number, count: number): number {
    return -1.05 + (i - (count - 1) / 2) * (count > 4 ? 1.3 : 1.5);
  }

  update(state: Readonly<State>, dt: number, time: number): void {
    const count = state.dice.length;
    const shown = !["duel", "duelEnd", "over"].includes(state.phase);
    this.dice.forEach((die, i) => {
      const leaf = this.leaves[i] as Mesh;
      const value = state.dice[i];
      die.visible = leaf.visible = shown && value !== undefined;
      if (value === undefined) return;
      const x = this.place(i, count);
      const bob = Math.sin(time * 1.4 + i * 2) * 0.025;
      leaf.position.set(x, 0.05 + bob, 0);
      const t = state.phase === "roll" ? Math.min(1, state.age / (0.65 + i * 0.09)) : 1;
      const fall = (1 - t) ** 2 * 5 + (t < 1 ? Math.abs(Math.sin(t * 9)) * (1 - t) * 0.9 : 0);
      die.position.set(x, 0.09 + SIZE / 2 + bob + fall, 0.05);
      die.quaternion.setFromUnitVectors(SIDES[value - 1] as Vector3, Y).premultiply(this.lean);
      if (t < 1) {
        this.axis.set(Math.sin(i * 3 + state.round), 0.4, Math.cos(i * 5 + state.round)).normalize();
        die.quaternion.premultiply(this.tumble.setFromAxisAngle(this.axis, (1 - t) * 9));
      }
      // A die that somebody took jumps up when the choices are shown.
      const taken = state.phase === "show" && state.players.some((p) => p.move?.die === i);
      const wanted = taken ? 1.12 : state.phase === "show" || state.phase === "hop" ? 0.8 : 1;
      die.scale.setScalar(die.scale.x + (wanted - die.scale.x) * damp(12, dt));
      if (taken && state.age < 0.35) die.position.y += Math.sin((state.age / 0.35) * Math.PI) * 0.5;
    });
  }
}
