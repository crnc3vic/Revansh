import { createRng, type Rng, rand, randInt, randRange } from "@gamerr/kit";
import type { Steps } from "@gamerr/kit/stage";
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import { type Block, CELL, HALF_X, HALF_Z, type Yard } from "../sim/yards.ts";
import { CREAM, INK, merge, tint, YELLOW } from "./models.ts";

export const WALL = 1.75;
/** Muted, so that only tanks and shells have strong colour. */
const STEEL = ["#9c5f4a", "#4d7a7c", "#a98b54", "#5d6b85", "#7d7f76"];
const APRON = 9;

/** The whole port: ground with everything that is painted on it, fence, containers, ramps and the quay around. */
export function* buildPort(yard: Yard, name: string, seed: number, shadows: boolean): Steps<Group> {
  const rng = createRng(seed);
  const group = new Group();
  const ground = new Mesh(
    new PlaneGeometry((HALF_X + APRON) * 2, (HALF_Z + APRON) * 2),
    new MeshLambertMaterial({ map: paintGround(yard, name, rng) }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  const water = new Mesh(new PlaneGeometry(260, 160), new MeshLambertMaterial({ color: "#1d4a55" }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = -3;
  group.add(ground, water);
  yield;

  const parts: BufferGeometry[] = [];
  for (const block of yard.blocks) {
    if (block.cx === 0) container(parts, block, 0, STEEL[randInt(rng, STEEL.length)] as string);
    else ramp(parts, block);
    yield;
  }
  fence(parts);
  yield;
  yield* surroundings(parts, rng);
  yield;
  const solid = new Mesh(merge(parts), new MeshLambertMaterial({ vertexColors: true }));
  solid.castShadow = solid.receiveShadow = shadows;
  group.add(solid);
  return group;
}

/** Corrugated steel with a frame, made of real ribs so that the low sun draws them. */
function container(parts: BufferGeometry[], b: Pick<Block, "x0" | "z0" | "x1" | "z1">, y: number, color: string): void {
  const w = b.x1 - b.x0;
  const d = b.z1 - b.z0;
  const x = (b.x0 + b.x1) / 2;
  const z = (b.z0 + b.z1) / 2;
  const base = new Color(color);
  const rib = base.clone().lerp(new Color(CREAM), 0.13);
  const frame = base.clone().lerp(new Color(INK), 0.35);
  parts.push(tint(new BoxGeometry(w - 0.24, WALL - 0.12, d - 0.24), base, x, y + WALL / 2, z));
  const long = w >= d;
  const length = long ? w : d;
  const count = Math.round(length / 0.4);
  for (let i = 1; i < count; i++) {
    const at = (i / count - 0.5) * length;
    parts.push(
      long
        ? tint(new BoxGeometry(0.17, WALL - 0.1, d - 0.08), rib, x + at, y + WALL / 2, z)
        : tint(new BoxGeometry(w - 0.08, WALL - 0.1, 0.17), rib, x, y + WALL / 2, z + at),
    );
  }
  for (const h of [0.1, WALL - 0.08]) {
    for (const s of [-1, 1]) {
      parts.push(tint(new BoxGeometry(w, 0.2, 0.2), frame, x, y + h, z + s * (d / 2 - 0.1)));
      parts.push(tint(new BoxGeometry(0.2, 0.2, d), frame, x + s * (w / 2 - 0.1), y + h, z));
    }
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      parts.push(
        tint(new BoxGeometry(0.26, WALL, 0.26), frame, x + sx * (w / 2 - 0.12), y + WALL / 2, z + sz * (d / 2 - 0.12)),
      );
}

/** A concrete wedge. Its slanted side has warning stripes, because that is where shells turn a corner. */
function ramp(parts: BufferGeometry[], b: Block): void {
  const h = WALL;
  const r = CELL / 2;
  // Ends of the slanted side, and the solid corner.
  const p = [b.mx + b.cz * r, b.mz - b.cx * r] as const;
  const q = [b.mx - b.cz * r, b.mz + b.cx * r] as const;
  const corner = [b.mx - b.cx * r, b.mz - b.cz * r] as const;
  const position: number[] = [];
  const color: number[] = [];
  const quad = (points: (readonly [number, number, number])[], c: Color, up: readonly [number, number, number]) => {
    const [a, e, f] = points as [
      readonly [number, number, number],
      readonly [number, number, number],
      readonly [number, number, number],
    ];
    const u = [e[0] - a[0], e[1] - a[1], e[2] - a[2]] as const;
    const v = [f[0] - a[0], f[1] - a[1], f[2] - a[2]] as const;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    const list = n[0] * up[0] + n[1] * up[1] + n[2] * up[2] >= 0 ? points : [...points].reverse();
    for (let i = 1; i + 1 < list.length; i++)
      for (const k of [0, i, i + 1]) {
        position.push(...(list[k] as [number, number, number]));
        color.push(c.r, c.g, c.b);
      }
  };
  const concrete = new Color("#b9b2a2");
  const mix = (t: number, y: number) => [p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t] as const;
  quad([mix(0, h), mix(1, h), [corner[0], h, corner[1]]], concrete, [0, 1, 0]);
  const side = concrete.clone().multiplyScalar(0.8);
  quad([mix(0, 0), mix(0, h), [corner[0], h, corner[1]], [corner[0], 0, corner[1]]], side, [
    p[0] - b.mx - b.cx,
    0,
    p[1] - b.mz - b.cz,
  ]);
  quad([mix(1, 0), mix(1, h), [corner[0], h, corner[1]], [corner[0], 0, corner[1]]], side, [
    q[0] - b.mx - b.cx,
    0,
    q[1] - b.mz - b.cz,
  ]);
  const stripes = 6;
  for (let i = 0; i < stripes; i++) {
    const c = new Color(i % 2 === 0 ? YELLOW : INK);
    quad([mix(i / stripes, 0), mix((i + 1) / stripes, 0), mix((i + 1) / stripes, h), mix(i / stripes, h)], c, [
      b.cx,
      0,
      b.cz,
    ]);
    // The same stripes along the edge of the top, where the camera sees them best.
    const inset = 0.3;
    const move = (point: readonly [number, number, number]) =>
      [point[0] - b.cx * inset, h + 0.01, point[2] - b.cz * inset] as const;
    const from = mix(0.12 + (i / stripes) * 0.76, h + 0.01);
    const to = mix(0.12 + ((i + 1) / stripes) * 0.76, h + 0.01);
    quad([from, to, move(to), move(from)], c, [0, 1, 0]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  parts.push(geometry);
}

/** A low concrete barrier with warning stripes on top. */
function fence(parts: BufferGeometry[]): void {
  const h = 1;
  const t = 0.8;
  const piece = 2;
  const row = (count: number, place: (i: number) => [number, number], along: boolean) => {
    for (let i = 0; i < count; i++) {
      const [x, z] = place(i);
      const size: [number, number] = along ? [piece - 0.06, t] : [t, piece - 0.06];
      parts.push(tint(new BoxGeometry(size[0], h, size[1]), i % 2 === 0 ? "#d9cfb8" : "#b5493a", x, h / 2, z));
    }
  };
  const long = (HALF_X * 2) / piece;
  const short = (HALF_Z * 2) / piece;
  for (const s of [-1, 1]) {
    row(long, (i) => [-HALF_X + (i + 0.5) * piece, s * (HALF_Z + t / 2)], true);
    row(short, (i) => [s * (HALF_X + t / 2), -HALF_Z + (i + 0.5) * piece], false);
    for (const e of [-1, 1])
      parts.push(tint(new BoxGeometry(1.3, 1.5, 1.3), YELLOW, s * (HALF_X + 0.5), 0.75, e * (HALF_Z + 0.5)));
  }
}

/** Stacks, bollards and tyres on the quay. Nothing here can be reached. */
function* surroundings(parts: BufferGeometry[], rng: Rng): Steps<void> {
  const stack = (x: number, z: number, w: number, d: number, high: number) => {
    for (let i = 0; i < high; i++) {
      const shift = randRange(rng, -0.15, 0.15);
      container(
        parts,
        { x0: x - w / 2 + shift, x1: x + w / 2 + shift, z0: z - d / 2, z1: z + d / 2 },
        i * WALL,
        STEEL[randInt(rng, STEEL.length)] as string,
      );
    }
  };
  for (const s of [-1, 1])
    for (const z of [-9, -2, 5]) {
      if (rand(rng) < 0.85) stack(s * (HALF_X + 4), z, 2.4, 6, z < 0 ? 2 : 1);
      yield;
    }
  for (let x = -20; x <= 20; x += 8) {
    if (rand(rng) < 0.7) stack(x, -HALF_Z - 4.4, 7, 2.6, 1 + randInt(rng, 2));
    yield;
  }
  for (let x = -21; x <= 21; x += 7) {
    parts.push(tint(new CylinderGeometry(0.45, 0.6, 0.9, 12), INK, x, 0.45, HALF_Z + 4));
    parts.push(tint(new CylinderGeometry(0.7, 0.7, 0.25, 12), INK, x, 0.95, HALF_Z + 4));
  }
  for (const [x, z] of [
    [-24.5, 11],
    [24.8, 11.5],
    [-15, HALF_Z + 2.4],
    [11, HALF_Z + 2.3],
  ] as const)
    for (let i = 0; i < 2; i++)
      parts.push(
        tint(
          new TorusGeometry(0.62, 0.27, 8, 16).rotateX(Math.PI / 2),
          "#2a2d30",
          x + Math.sign(x) * (Math.abs(x) > HALF_X ? 2.4 : 0) + i * 0.15,
          0.28 + i * 0.5,
          z,
        ),
      );
}

/** Slabs, paint, tyre marks and soft shade at the foot of every wall, in one picture. */
function paintGround(yard: Yard, name: string, rng: Rng): CanvasTexture {
  const scale = 30;
  const w = (HALF_X + APRON) * 2;
  const d = (HALF_Z + APRON) * 2;
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = d * scale;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  g.scale(scale, scale);
  g.translate(w / 2, d / 2);
  g.fillStyle = "#68707a";
  g.fillRect(-w / 2, -d / 2, w, d);
  g.fillStyle = "#777f87";
  g.fillRect(-HALF_X, -HALF_Z, HALF_X * 2, HALF_Z * 2);
  // Slabs of slightly different age.
  for (let x = -HALF_X; x < HALF_X; x += 4)
    for (let z = -HALF_Z - 1; z < HALF_Z; z += 4) {
      g.fillStyle = rand(rng) < 0.5 ? "#fff2d8" : "#10202c";
      g.globalAlpha = rand(rng) * 0.07;
      g.fillRect(x, Math.max(z, -HALF_Z), 4, 4);
    }
  g.globalAlpha = 0.28;
  g.strokeStyle = "#2c343c";
  g.lineWidth = 0.07;
  for (let x = -HALF_X; x <= HALF_X; x += 4) line(g, x, -HALF_Z, x, HALF_Z);
  for (let z = -HALF_Z + 3; z <= HALF_Z; z += 4) line(g, -HALF_X, z, HALF_X, z);
  // Grit.
  for (let i = 0; i < 5000; i++) {
    g.globalAlpha = 0.05 + rand(rng) * 0.12;
    g.fillStyle = rand(rng) < 0.5 ? "#e8e0cc" : "#232b32";
    const s = 0.04 + rand(rng) * 0.07;
    g.fillRect(randRange(rng, -w / 2, w / 2), randRange(rng, -d / 2, d / 2), s, s);
  }
  // Oil.
  for (let i = 0; i < 12; i++) {
    const x = randRange(rng, -HALF_X, HALF_X);
    const z = randRange(rng, -HALF_Z, HALF_Z);
    const r = randRange(rng, 0.8, 2.4);
    const fade = g.createRadialGradient(x, z, 0, x, z, r);
    fade.addColorStop(0, "rgba(20,26,32,0.35)");
    fade.addColorStop(1, "rgba(20,26,32,0)");
    g.globalAlpha = 1;
    g.fillStyle = fade;
    g.fillRect(x - r, z - r, r * 2, r * 2);
  }
  // Tyre marks.
  g.strokeStyle = "#1f262c";
  g.lineWidth = 0.3;
  for (let i = 0; i < 9; i++) {
    const x = randRange(rng, -20, 20);
    const z = randRange(rng, -10, 10);
    const a = rand(rng) * 6.3;
    const r = randRange(rng, 4, 9);
    g.globalAlpha = 0.16;
    for (const side of [0, 1.5]) {
      g.beginPath();
      g.arc(x, z, r + side, a, a + randRange(rng, 0.7, 1.4));
      g.stroke();
    }
  }
  // Worn paint: parking bays, a centre circle and large letters.
  g.globalAlpha = 0.62;
  g.strokeStyle = YELLOW;
  g.lineWidth = 0.16;
  for (const { x, z } of yard.starts) {
    g.strokeRect(x - 1.7, z - 1.7, 3.4, 3.4);
    g.save();
    g.globalAlpha = 0.16;
    g.fillStyle = YELLOW;
    g.fillRect(x - 1.7, z - 1.7, 3.4, 3.4);
    g.restore();
  }
  g.strokeStyle = CREAM;
  g.globalAlpha = 0.4;
  g.setLineDash([1.2, 0.8]);
  g.strokeRect(-HALF_X + 0.9, -HALF_Z + 0.9, HALF_X * 2 - 1.8, HALF_Z * 2 - 1.8);
  g.setLineDash([]);
  g.fillStyle = CREAM;
  g.globalAlpha = 0.17;
  g.font = "900 5px 'Archivo Variable', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name.toUpperCase(), 0, 0.3, HALF_X * 1.7);
  // Shade at the foot of walls. It stays when a TV draws no shadows.
  g.globalAlpha = 1;
  g.filter = `blur(${0.45 * scale}px)`;
  g.fillStyle = "rgba(16,24,32,0.75)";
  for (const b of yard.blocks) {
    g.beginPath();
    if (b.cx === 0) g.rect(b.x0 - 0.15, b.z0 - 0.15, b.x1 - b.x0 + 0.3, b.z1 - b.z0 + 0.3);
    else {
      g.moveTo(b.mx + b.cz, b.mz - b.cx);
      g.lineTo(b.mx - b.cz, b.mz + b.cx);
      g.lineTo(b.mx - b.cx, b.mz - b.cz);
    }
    g.fill();
  }
  g.lineWidth = 0.7;
  g.strokeStyle = "rgba(16,24,32,0.7)";
  g.strokeRect(-HALF_X, -HALF_Z, HALF_X * 2, HALF_Z * 2);
  g.filter = "none";
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function line(g: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number): void {
  g.beginPath();
  g.moveTo(x0, z0);
  g.lineTo(x1, z1);
  g.stroke();
}
