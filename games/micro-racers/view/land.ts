import { createRng, type Rng, rand, randRange } from "@gamerr/kit";
import type { Steps } from "@gamerr/kit/stage";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from "three";
import { ROAD_HALF, type Track, VERGE } from "../sim/tracks.ts";

const WIDTH = 150;
const DEPTH = 96;
const CELL = 1.25;
const COLS = Math.round(WIDTH / CELL);
const ROWS = Math.round(DEPTH / CELL);
/** Thickness of one sheet of paper. */
export const SHEET = 1.15;

/** The whole landscape of one track: stacked paper, a road, trees and a start line. */
export function* buildLand(track: Track, seed: number, grain: CanvasTexture): Steps<Group> {
  const group = new Group();
  const rng = createRng(seed);
  const height = heights(track, rng);
  const field = yield* measure(height);
  const water = new Mesh(
    new PlaneGeometry(WIDTH * 2.4, DEPTH * 3),
    new MeshLambertMaterial({ color: track.look.water, map: grain }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -SHEET * 1.6;
  water.receiveShadow = true;
  // The highest sheet is drawn first, so that the TV does not colour what it hides.
  water.renderOrder = track.look.layers.length;
  group.add(water);

  // One sheet of shore below the road, then the hills above it.
  for (const [i, color] of track.look.layers.entries()) {
    const level = i - 1;
    const sheet = new Mesh(
      yield* cutSheet(field, level),
      new MeshLambertMaterial({ color, map: grain, side: DoubleSide }),
    );
    sheet.receiveShadow = true;
    sheet.castShadow = level >= 0;
    sheet.renderOrder = track.look.layers.length - 1 - i;
    group.add(sheet);
    yield;
  }
  group.add(road(track, grain), startLine(track));
  yield;
  group.add(yield* trees(track, height, rng));
  return group;
}

type Height = (x: number, z: number) => number;

/** Height in sheets. 0 is the ground that the road lies on, below -0.5 is water. */
function heights(track: Track, rng: Rng): Height {
  const waves = Array.from({ length: 7 }, (_, i) => {
    const size = i < 3 ? randRange(rng, 0.045, 0.08) : randRange(rng, 0.1, 0.17);
    const turn = randRange(rng, 0, Math.PI * 2);
    return {
      x: Math.cos(turn) * size,
      z: Math.sin(turn) * size,
      shift: randRange(rng, 0, 7),
      tall: i < 3 ? 1.15 : 0.5,
    };
  });
  const flat = ROAD_HALF + VERGE + 0.9;
  return (x, z) => {
    let near = Number.POSITIVE_INFINITY;
    for (let i = 0; i < track.length; i += 2) {
      const d = (x - (track.x[i] as number)) ** 2 + (z - (track.z[i] as number)) ** 2;
      if (d < near) near = d;
    }
    const away = Math.max(0, Math.sqrt(near) - flat);
    let wave = 0.7;
    for (const w of waves) wave += Math.sin(x * w.x + z * w.z + w.shift) * w.tall;
    // The land in front of the camera stays low, so that it never hides a car.
    const front = z > 0 ? Math.max(0, 1 - Math.max(0, z - 4) / 16) : 1;
    const rise = wave > 0 ? wave * 1.5 * (0.35 + 0.65 * front) : wave * 1.2;
    const land = rise * Math.min(1, away / 5) + (away > 0 ? Math.min(0.6, away * 0.35) * Math.sign(rise) : 0);
    // The land ends in a wavy coast before the edge of the picture.
    const out = Math.max(Math.abs(x) / 66, Math.abs(z + 3) / 41) + Math.sin(x * 0.13 + z * 0.17) * 0.05;
    return land - Math.max(0, out - 0.86) * 26 * Math.min(1, away / 4);
  };
}

/** The height at every corner of the grid, row by row. All sheets are cut from it. */
function* measure(height: Height): Steps<number[]> {
  const field: number[] = [];
  for (let r = 0; r <= ROWS; r++) {
    if (r % 3 === 2) yield;
    for (let c = 0; c <= COLS; c++) field.push(height(c * CELL - WIDTH / 2, r * CELL - DEPTH / 2));
  }
  return field;
}

/** Cuts one sheet of paper along a height line: its flat top, and the cut edge around it. */
function* cutSheet(field: readonly number[], level: number): Steps<BufferGeometry> {
  const line = level - 0.5;
  const top = level * SHEET;
  const bottom = top - SHEET;
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    position.push(x, y, z);
    normal.push(nx, ny, nz);
    uv.push((x + y) / 24, (z + y) / 24);
  };
  const corners = [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
  ] as const;
  for (let r = 0; r < ROWS; r++) {
    if (r % 20 === 19) yield;
    for (let c = 0; c < COLS; c++) {
      const v = corners.map(([dx, dz]) => (field[(r + dz) * (COLS + 1) + c + dx] as number) - line);
      if (v.every((n) => n <= 0)) continue;
      const shape: { x: number; z: number; cut: boolean }[] = [];
      for (let k = 0; k < 4; k++) {
        const [ax, az] = corners[k] as readonly [number, number];
        const [bx, bz] = corners[(k + 1) % 4] as readonly [number, number];
        const a = v[k] as number;
        const b = v[(k + 1) % 4] as number;
        const x = (n: number) => (c + n) * CELL - WIDTH / 2;
        const z = (n: number) => (r + n) * CELL - DEPTH / 2;
        if (a > 0) shape.push({ x: x(ax), z: z(az), cut: false });
        if (a > 0 !== b > 0) {
          const t = a / (a - b);
          shape.push({ x: x(ax + (bx - ax) * t), z: z(az + (bz - az) * t), cut: true });
        }
      }
      for (let k = 1; k + 1 < shape.length; k++) {
        for (const p of [shape[0], shape[k], shape[k + 1]]) if (p) add(p.x, top, p.z, 0, 1, 0);
      }
      for (let k = 0; k < shape.length; k++) {
        const p = shape[k];
        const q = shape[(k + 1) % shape.length];
        if (!p?.cut || !q?.cut) continue;
        const length = Math.hypot(q.x - p.x, q.z - p.z) || 1;
        const nx = -(q.z - p.z) / length;
        const nz = (q.x - p.x) / length;
        add(p.x, top, p.z, nx, 0, nz);
        add(p.x, bottom, p.z, nx, 0, nz);
        add(q.x, bottom, q.z, nx, 0, nz);
        add(p.x, top, p.z, nx, 0, nz);
        add(q.x, bottom, q.z, nx, 0, nz);
        add(q.x, top, q.z, nx, 0, nz);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  return geometry;
}

/** The road is one strip with painted edges and a dashed middle, coloured per vertex. */
function road(track: Track, grain: CanvasTexture): Mesh {
  const base = new Color(track.look.road);
  const paint = new Color("#fff3da");
  const red = new Color("#e8472f");
  const position: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  // Pairs of points make bands with hard colour edges.
  const bands = [
    { from: -ROAD_HALF, to: -ROAD_HALF + 0.55, kind: "edge" },
    { from: -ROAD_HALF + 0.55, to: -0.14, kind: "road" },
    { from: -0.14, to: 0.14, kind: "middle" },
    { from: 0.14, to: ROAD_HALF - 0.55, kind: "road" },
    { from: ROAD_HALF - 0.55, to: ROAD_HALF, kind: "edge" },
  ];
  const point = (i: number, side: number, c: Color) => {
    const k = i % track.length;
    const a = track.angle[k] as number;
    const x = (track.x[k] as number) - Math.sin(a) * side;
    const z = (track.z[k] as number) + Math.cos(a) * side;
    position.push(x, 0.08, z);
    color.push(c.r, c.g, c.b);
    uv.push(x / 24, z / 24);
  };
  for (let i = 0; i < track.length; i++) {
    for (const { from, to, kind } of bands) {
      const c = kind === "edge" ? (i % 6 < 3 ? paint : red) : kind === "middle" && i % 8 < 4 ? paint : base;
      const n = position.length / 3;
      point(i, from, c);
      point(i, to, c);
      point(i + 1, from, c);
      point(i + 1, to, c);
      index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(position.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3),
  );
  geometry.setIndex(index);
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, map: grain }));
  mesh.receiveShadow = true;
  return mesh;
}

function startLine(track: Track): InstancedMesh {
  const size = 0.9;
  const across = Math.floor((ROAD_HALF * 2) / size);
  const squares = new InstancedMesh(new PlaneGeometry(size, size), new MeshLambertMaterial(), across * 3);
  const a = track.angle[0] as number;
  const turn = new Quaternion()
    .setFromAxisAngle(new Vector3(0, 1, 0), -a)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2));
  const matrix = new Matrix4();
  let n = 0;
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < across; k++) {
      const side = (k - (across - 1) / 2) * size;
      const along = (row - 1) * size;
      const x = (track.x[0] as number) - Math.sin(a) * side + Math.cos(a) * along;
      const z = (track.z[0] as number) + Math.cos(a) * side + Math.sin(a) * along;
      squares.setMatrixAt(n, matrix.compose(new Vector3(x, 0.11, z), turn, new Vector3(1, 1, 1)));
      squares.setColorAt(n++, new Color((row + k) % 2 === 0 ? "#fff3da" : "#221f22"));
    }
  }
  squares.receiveShadow = true;
  return squares;
}

/** Trees are two or three folded paper triangles that cross each other. */
function* trees(track: Track, height: Height, rng: Rng): Steps<InstancedMesh> {
  const position: number[] = [];
  for (let blade = 0; blade < 3; blade++) {
    const a = (blade / 3) * Math.PI;
    const [cx, sz] = [Math.cos(a), Math.sin(a)];
    for (const [low, high, half] of [
      [0.3, 2.3, 1.05],
      [1.3, 3.5, 0.78],
    ] as const) {
      position.push(-cx * half, low, -sz * half, cx * half, low, sz * half, 0, high, 0);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  // Light all blades from above, or they flicker between bright and dark.
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(position.map((_, i) => (i % 3 === 1 ? 0.9 : 0.25))), 3),
  );
  const spots: { x: number; y: number; z: number }[] = [];
  for (let tries = 0; tries < 1500 && spots.length < 170; tries++) {
    if (tries % 150 === 149) yield;
    const x = randRange(rng, -66, 66);
    const z = randRange(rng, -40, 36);
    const h = height(x, z);
    const sheet = Math.min(track.look.layers.length - 2, Math.floor(h + 0.5));
    // Keep clear of water, the road and the edges of a sheet.
    if (sheet < 1 || Math.abs(h + 0.5 - Math.floor(h + 0.5) - 0.5) > 0.36) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 1.7)) continue;
    spots.push({ x, y: sheet * SHEET, z });
  }
  const mesh = new InstancedMesh(geometry, new MeshLambertMaterial({ side: DoubleSide }), spots.length);
  const matrix = new Matrix4();
  const up = new Vector3(0, 1, 0);
  const dark = new Color(track.look.layers.at(-1)).multiplyScalar(0.8);
  const light = new Color(track.look.layers[2]);
  spots.forEach((s, i) => {
    const size = randRange(rng, 0.75, 1.35);
    matrix.compose(
      new Vector3(s.x, s.y, s.z),
      new Quaternion().setFromAxisAngle(up, rand(rng) * 3),
      new Vector3(size, size * randRange(rng, 0.9, 1.3), size),
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, dark.clone().lerp(light, rand(rng) * 0.55));
  });
  mesh.castShadow = true;
  return mesh;
}

/** Faint fibres, so that flat colour reads as paper. */
export function paperGrain(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, 512, 512);
  const rng = createRng(7);
  for (let i = 0; i < 5200; i++) {
    pen.strokeStyle = rand(rng) > 0.5 ? "rgba(120,90,60,0.07)" : "rgba(255,255,255,0.35)";
    const x = rand(rng) * 512;
    const y = rand(rng) * 512;
    const a = rand(rng) * Math.PI;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
    pen.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
