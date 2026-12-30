import { merge, tint } from "@gamerr/kit/clay";
import {
  type BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
} from "three";
import { RULES } from "../sim/rules.ts";
import { deckTexture, FAIR, glowTexture, skyTexture } from "./paint.ts";

/** Half the width of the pier, and its far end. The front row stands at z = 0. */
export const SIDE = 3.35;
export const END = RULES.length - RULES.pier;

/** The pier, the painted sea and the canvas. Nothing here knows about the match. */
export class Fair {
  readonly group = new Group();
  private readonly waves: Mesh[];
  private readonly bulbs: InstancedMesh;
  private readonly bulbCount: number;
  private readonly tone = new Color();
  /** Grows when something falls into the water. */
  swell = 0;

  constructor() {
    const near = 11;
    const deck = new Mesh(
      new PlaneGeometry(SIDE * 2, near - END).rotateX(-Math.PI / 2).translate(0, 0, (near + END) / 2),
      new MeshBasicMaterial({ map: deckTexture() }),
    );
    const sky = new Mesh(new PlaneGeometry(13, 5.4), new MeshBasicMaterial({ map: skyTexture() }));
    sky.position.set(0, 0.85, -7);
    const water = new Mesh(
      new PlaneGeometry(30, 24).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: "#203f47" }),
    );
    water.position.set(0, -0.75, 3);
    this.waves = [wave("#3f7478", 0.42, -5.2, 0.9), wave("#2f5d62", 0.18, -4.1, 1.15), wave("#264d55", -0.08, -3, 1.4)];

    const wood: BufferGeometry[] = [];
    const lamps: [number, number, number][] = [];
    for (const side of [-1, 1]) {
      for (const z of [-2.1, -0.2, 1.7, 3.6]) {
        wood.push(tint(new CylinderGeometry(0.075, 0.085, 0.95, 10), "#6d4d3d", side * SIDE, 0.3, z));
        wood.push(tint(new CylinderGeometry(0.1, 0.1, 0.07, 10), FAIR.cream, side * SIDE, 0.79, z));
      }
      // Two posts carry the canvas.
      wood.push(tint(new CylinderGeometry(0.085, 0.085, 3.4, 10), "#7d4a38", side * (SIDE + 0.12), 1.4, 0.8));
      for (let i = 0; i < 6; i++)
        wood.push(
          tint(new CylinderGeometry(0.095, 0.095, 0.16, 10), FAIR.cream, side * (SIDE + 0.12), 0.25 + i * 0.36, 0.8),
        );
      wood.push(
        tint(new CylinderGeometry(0.025, 0.025, 5.7, 6).rotateX(Math.PI / 2), "#d8c39b", side * SIDE, 0.62, 0.75),
      );
    }
    const posts = new Mesh(merge(wood), new MeshLambertMaterial({ vertexColors: true }));

    const canvas = new Mesh(valance(), new MeshLambertMaterial({ vertexColors: true, side: 2 }));
    canvas.position.set(0, 0, 1);
    // A string of lamps hangs in bows under the canvas.
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const bow = Math.abs(Math.sin(u * Math.PI * 4));
      lamps.push([-3.5 + u * 7, 2.06 - bow * 0.16, 1.06]);
    }
    for (const side of [-1, 1]) for (const z of [-2.1, -0.2, 1.7, 3.6]) lamps.push([side * SIDE, 0.89, z]);
    this.bulbCount = lamps.length;
    this.bulbs = new InstancedMesh(new SphereGeometry(0.045, 10, 8), new MeshBasicMaterial(), lamps.length);
    const glow = new InstancedMesh(
      new PlaneGeometry(0.44, 0.44),
      new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false }),
      lamps.length,
    );
    const matrix = new Matrix4();
    lamps.forEach(([x, y, z], i) => {
      matrix.makeTranslation(x, y, z);
      this.bulbs.setMatrixAt(i, matrix);
      this.bulbs.setColorAt(i, this.tone.set("#ffdf9a"));
      glow.setMatrixAt(i, matrix);
    });
    this.bulbs.frustumCulled = glow.frustumCulled = false;
    this.group.add(sky, ...this.waves, water, deck, posts, canvas, this.bulbs, glow);
  }

  /** `party` is 0 to 1: how fast the lamps chase each other. */
  update(time: number, dt: number, party: number, calm: boolean): void {
    this.swell = Math.max(0, this.swell - dt * 0.8);
    this.waves.forEach((mesh, i) => {
      const slow = calm ? 0.3 : 1;
      mesh.position.x = Math.sin(time * (0.7 + i * 0.12) + i * 2) * 0.32 * slow;
      mesh.position.y =
        (mesh.userData.y as number) + Math.sin(time * 1.4 + i * 1.7) * (0.03 + this.swell * 0.16) * slow;
    });
    for (let i = 0; i < this.bulbCount; i++) {
      const beat = 0.5 + 0.5 * Math.sin(time * (1.5 + party * 5) - i * 0.9);
      const light = calm ? 0.9 : 0.72 + beat * 0.28;
      this.bulbs.setColorAt(i, this.tone.set("#ffe3a3").multiplyScalar(light));
    }
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
  }
}

/** A row of waves sawn out of board, with a pale crest. */
function wave(color: string, top: number, z: number, length: number): Mesh {
  const line = (drop: number) => {
    const path = new Shape();
    path.moveTo(-8, -2.2);
    for (let x = -8; x < 8; x += length) {
      path.quadraticCurveTo(x + length * 0.28, -drop + 0.02, x + length * 0.62, 0.2 - drop);
      path.quadraticCurveTo(x + length * 0.7, 0.02 - drop, x + length, -drop);
    }
    path.lineTo(9, -2.2);
    return new ShapeGeometry(path, 6);
  };
  const mesh = new Mesh(
    merge([tint(line(0), "#b9c3ae"), tint(line(0.05), color, 0, 0, 0.01)]),
    new MeshBasicMaterial({ vertexColors: true }),
  );
  mesh.userData.y = top;
  mesh.position.set(0, top, z);
  return mesh;
}

/** Striped canvas with round flaps. */
function valance(): BufferGeometry {
  const wide = 0.46;
  const parts: BufferGeometry[] = [];
  for (let i = -9; i <= 9; i++) {
    const color = i % 2 === 0 ? "#b04a36" : "#e2d2b4";
    parts.push(tint(new PlaneGeometry(wide, 0.7), color, i * wide, 2.62, 0));
    parts.push(tint(new CircleGeometry(wide / 2, 16, Math.PI, Math.PI), color, i * wide, 2.27, 0));
  }
  return merge(parts);
}
