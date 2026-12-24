import {
  type BufferGeometry,
  CanvasTexture,
  type Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
} from "three";
import { RULES } from "../sim/rules.ts";
import { BRASS, block, CREAM, disc, INK, merge, tint } from "./shapes.ts";

/** Colours of the poster, from the top of the sky to the platform. */
export const SKY = ["#1c2140", "#2b2a4e", "#46355c", "#6d4763", "#9c5f62", "#cd8362", "#efb27a"] as const;
const PEAK_LIT = "#a9727a";
const PEAK_DARK = "#5a3f63";
const HILL_LIT = "#35565a";
const HILL_DARK = "#27414b";
const PINE = "#172c37";
const FLOOR = RULES.floor;

const flat = (points: readonly (readonly [number, number])[], color: string, z: number): BufferGeometry => {
  const shape = new Shape();
  points.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  return tint(new ShapeGeometry(shape), color, 0, 0, z);
};

/** The view from the platform: a painted valley that never moves, and what belongs to the station. */
export class Scenery {
  readonly group = new Group();
  readonly train: Mesh;
  private readonly arm: Mesh;
  private readonly lamp: MeshBasicMaterial;

  constructor() {
    this.group.add(new Mesh(valley(), new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: true })));
    const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const station = new Mesh(platform(), solid);
    station.receiveShadow = true;
    this.group.add(station);
    this.train = new Mesh(carriages(), new MeshBasicMaterial({ vertexColors: true }));
    this.train.visible = false;
    this.arm = new Mesh(
      merge([block(2, 0.42, 0.12, "#d8452e", -1, 0, 0), block(0.3, 0.44, 0.14, CREAM, -1.6, 0, 0)]),
      solid,
    );
    this.arm.position.set(-15.2, 6.2, -2.6);
    this.lamp = new MeshBasicMaterial({ color: "#4fd08b" });
    const light = new Mesh(disc(0.3, 0.2, "#ffffff", -14.8, 5.2, -2.4, 16), this.lamp);
    const spot = softSpot();
    const halos = [-12.5, 12.5].map((x) => {
      const halo = new Mesh(
        new PlaneGeometry(9, 9),
        new MeshBasicMaterial({ map: spot, color: "#ffc67a", transparent: true, opacity: 0.4, depthWrite: false }),
      );
      halo.position.set(x, 8.2, -2.8);
      return halo;
    });
    this.group.add(this.train, this.arm, light, ...halos);
  }

  /** `since` counts from the moment the train arrives. Below 0 it is still on its way. */
  update(since: number | null, dt: number, time: number): void {
    const coming = since !== null && since < RULES.trainSeconds;
    this.arm.rotation.z += ((coming ? -0.75 : 0) - this.arm.rotation.z) * Math.min(1, dt * 7);
    this.lamp.color.set(coming ? (since < 0 && Math.floor(time * 2.5) % 2 ? "#5a2020" : "#ff5a3c") : "#4fd08b");
    const passing = since !== null && since > -0.4 && since < RULES.trainSeconds + 0.4;
    this.train.visible = passing;
    if (passing) this.train.position.x = -78 + ((since + 0.4) / (RULES.trainSeconds + 0.8)) * 156;
  }
}

function valley(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const z = -60;
  // Bands of sky, as a printer would lay them.
  const bands = [120, 47, 35, 26, 19, 13, 8, -30];
  SKY.forEach((color, i) => {
    const [top, low] = [bands[i] as number, bands[i + 1] as number];
    parts.push(tint(new PlaneGeometry(260, top - low), color, 0, (top + low) / 2, z));
  });
  parts.push(disc(5.2, 0.01, "#f7d59a", 19, 15.5, z + 0.6, 48));
  for (const [x, y, w] of [
    [-30, 27, 15],
    [-22, 28.4, 9],
    [26, 21.5, 17],
    [33, 23, 8],
    [-6, 38, 12],
    [12, 32.5, 8],
  ] as const)
    parts.push(cloud(x, y, w, y > 30 ? "#5b4268" : "#b87768", z + 0.8));
  // Far peaks, lit from the right, where the sun goes down.
  for (const [x, top, half] of [
    [-37, 25, 17],
    [-19, 20, 13],
    [-3, 28, 19],
    [15, 17, 12],
    [34, 24, 16],
    [50, 18, 14],
  ] as const) {
    parts.push(
      flat(
        [
          [x - half, -8],
          [x + 1.6, -8],
          [x - 0.8, top * 0.55],
          [x, top],
        ],
        PEAK_DARK,
        z + 1,
      ),
    );
    parts.push(
      flat(
        [
          [x + 1.4, -8],
          [x + half, -8],
          [x, top],
          [x - 0.8, top * 0.55],
        ],
        PEAK_LIT,
        z + 1.05,
      ),
    );
    const cap = top * 0.76;
    const side = half * 0.2;
    parts.push(
      flat(
        [
          [x, cap - 1.6],
          [x + side * 0.55, cap + 0.8],
          [x + side * 1.15, cap - 0.4],
          [x, top],
        ],
        "#f3c9a2",
        z + 1.1,
      ),
    );
    parts.push(
      flat(
        [
          [x - side * 1.05, cap - 0.5],
          [x - side * 0.5, cap + 0.9],
          [x, cap - 1.6],
          [x, top],
        ],
        "#8d6a88",
        z + 1.1,
      ),
    );
  }
  const ridge = (base: number, size: number, step: number, color: string, depth: number, seed: number) => {
    const points: [number, number][] = [[-70, -12]];
    points.push([70, -12]);
    for (let x = 70; x >= -70; x -= step)
      points.push([x, base + Math.sin(x * 0.11 + seed) * size + Math.sin(x * 0.27 + seed * 2) * size * 0.4]);
    parts.push(flat(points, color, depth));
  };
  ridge(5.5, 2.4, 2, HILL_LIT, z + 2, 1);
  ridge(2.6, 1.8, 2, HILL_DARK, z + 3, 3.4);
  // Windows of a village.
  for (const [x, y] of [
    [-27, 3.2],
    [-26, 2.4],
    [-24.6, 3],
    [-23.5, 2.2],
    [-29, 2.5],
    [22, 3.4],
    [23.4, 2.7],
    [24.6, 3.3],
    [27, 2.6],
  ] as const)
    parts.push(tint(new PlaneGeometry(0.42, 0.5), "#ffd98a", x, y, z + 3.2));
  for (let i = 0; i < 72; i++) {
    const x = -73 + i * 2.05 + Math.sin(i * 7.3) * 0.8;
    const h = 5.2 + Math.sin(i * 12.9) * 2.2;
    for (const k of [0, 1, 2]) {
      const w = (1.7 - k * 0.42) * (h / 5.5);
      const y = -5 + k * h * 0.25;
      parts.push(
        flat(
          [
            [x - w, y],
            [x + w, y],
            [x, y + h * 0.5],
          ],
          PINE,
          z + 4,
        ),
      );
    }
    parts.push(tint(new PlaneGeometry(3, 6), PINE, x, -6, z + 4));
  }
  return shadeSky(merge(parts));
}

/** A little darker towards the sides, so that the middle of the picture leads the eye. */
function shadeSky(geometry: BufferGeometry): BufferGeometry {
  const at = geometry.getAttribute("position");
  const color = geometry.getAttribute("color") as Float32BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const dim = 1 - Math.min(0.3, (Math.abs(at.getX(i)) / 60) ** 2 * 0.4);
    color.setXYZ(i, color.getX(i) * dim, color.getY(i) * dim, color.getZ(i) * dim);
  }
  return geometry;
}

function cloud(x: number, y: number, w: number, color: string, z: number): BufferGeometry {
  const h = w * 0.07;
  return merge([
    tint(new PlaneGeometry(w, h), color, x, y, z),
    tint(new PlaneGeometry(w * 0.6, h), color, x + w * 0.12, y + h, z),
    tint(new PlaneGeometry(w * 0.5, h), color, x - w * 0.2, y - h, z),
  ]);
}

function platform(): BufferGeometry {
  const parts = [
    block(130, 16, 13, "#4a3a50", 0, FLOOR - 8, 1),
    block(130, 0.06, 0.7, CREAM, 0, FLOOR + 0.02, 6.6),
    block(130, 0.5, 0.2, "#6a5064", 0, FLOOR - 0.25, 7.55),
    // The track behind the platform.
    block(130, 0.3, 4.6, "#2a2536", 0, FLOOR - 1.2, -8.6),
  ];
  for (let x = -61.6; x <= 61.6; x += 2.2) parts.push(block(0.05, 0.02, 11, "#3d2f45", x, FLOOR + 0.02, 0.6));
  for (const z of [-3, 0.4, 3.8]) parts.push(block(130, 0.02, 0.05, "#3d2f45", 0, FLOOR + 0.02, z));
  for (const x of [-12.5, 12.5]) {
    parts.push(
      block(0.8, 0.7, 0.8, INK, x, FLOOR + 0.35, -3),
      block(0.26, 10.4, 0.26, "#2f5a56", x, FLOOR + 5.2, -3),
      block(1.5, 0.2, 0.3, "#2f5a56", x, 7, -3),
      disc(0.72, 0.6, "#fff0c4", x, 8.2, -3),
      block(1.1, 0.24, 1.1, INK, x, 9, -3),
    );
  }
  // The signal.
  parts.push(block(0.24, 10, 0.24, CREAM, -14.8, FLOOR + 5, -2.8), disc(0.2, 0.3, BRASS, -14.8, 7.5, -2.8, 12));
  // Benches with nobody on them.
  for (const x of [-18.5, 18.5]) {
    parts.push(
      block(4.4, 0.2, 1.1, "#8a5233", x, FLOOR + 1, -2.6),
      block(4.4, 0.7, 0.16, "#8a5233", x, FLOOR + 1.9, -3.1),
    );
    for (const side of [-1.8, 1.8]) parts.push(block(0.18, 1.9, 1, INK, x + side, FLOOR + 0.95, -2.8));
  }
  return merge(parts);
}

function carriages(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const z = -7;
  const floor = FLOOR - 0.9;
  for (let car = 0; car < 5; car++) {
    const x = 26 - car * 12.6;
    parts.push(
      block(12, 4.4, 3, "#24474a", x, floor + 3.2, z),
      block(12.02, 0.34, 3.05, "#d9a65a", x, floor + 1.6, z),
      block(11.4, 0.4, 3.2, "#182a33", x, floor + 5.5, z),
      block(0.9, 3, 1, INK, x - 6.3, floor + 2.6, z),
    );
    for (let i = 0; i < 6; i++)
      parts.push(block(1.15, 1.35, 0.1, "#ffd98a", x - 4.75 + i * 1.9, floor + 3.7, z + 1.52));
  }
  const x = 37.5;
  parts.push(
    block(4, 5.6, 3, "#7e2f2a", x - 2.6, floor + 3.6, z),
    block(2, 1.5, 0.1, "#ffd98a", x - 2.6, floor + 4.8, z + 1.52),
    block(6.5, 3, 2.6, "#1b2028", x + 2, floor + 2.9, z),
    block(0.3, 3.06, 2.66, "#d9a65a", x + 0.6, floor + 2.9, z),
    block(0.3, 3.06, 2.66, "#d9a65a", x + 3.6, floor + 2.9, z),
    block(1, 1.9, 1, "#1b2028", x + 4, floor + 5.2, z),
    block(0.3, 0.9, 0.9, "#fff0c4", x + 5.3, floor + 3, z),
  );
  return merge(parts);
}

/** White in the middle, clear at the rim. */
export function softSpot(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.4, "rgba(255,255,255,0.35)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}
