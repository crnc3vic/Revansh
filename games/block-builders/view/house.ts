import { createRng, rand } from "@gamerr/kit";
import {
  type BufferGeometry,
  CylinderGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Shape,
  SphereGeometry,
} from "three";
import { needs, type Plot, STAGE } from "../sim/index.ts";
import { DOORS, PAINT } from "./paint.ts";
import { box, merge, shades, signShape, tint } from "./shapes.ts";

const W = 2.3;
const D = 1.6;
const RISE = 1.35;
const EAVES = 0.32;
const FRONT = D + 0.02;

export const wallHeight = (tall: boolean): number => (tall ? 3.3 : 2.1);
const BASE = 0.28;

interface Parts {
  base: BufferGeometry;
  layers: BufferGeometry[];
  frame: BufferGeometry;
  roof: BufferGeometry[];
}

/** A stone house in the pieces in which it is built. Its middle is at 0, 0 and the door looks at the viewer. */
export function parts(seed: number, tall: boolean): Parts {
  const p = { tall, stage: STAGE.walls } as Plot;
  const count = needs(p)!.count;
  const tiles = needs({ ...p, stage: STAGE.roof })!.count;
  const height = wallHeight(tall);
  const stone = shades(seed, PAINT.stone, 0.22);
  const rng = createRng(seed);
  const pave = shades(seed + 1, PAINT.stoneDark, 0.2);
  const base: BufferGeometry[] = [box(5.2, BASE, 3.8, PAINT.stoneDark, 0, BASE / 2, 0)];
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 6; j++)
      base.push(box(0.53, 0.05, 0.58, pave(), -2.28 + i * 0.57, BASE + 0.01, -1.55 + j * 0.62));

  const rows = tall ? 8 : 6;
  const rowHeight = height / rows;
  const layers: BufferGeometry[][] = Array.from({ length: count }, () => []);
  const windows = windowSpots(tall);
  for (let r = 0; r < rows; r++) {
    const y = BASE + (r + 0.5) * rowHeight;
    const into = layers[Math.floor((r / rows) * count)]!;
    const side = (long: number, place: (at: number, size: number) => BufferGeometry | null) => {
      for (let at = -long - (r % 2) * 0.2; at < long - 0.05; ) {
        const from = Math.max(-long, at);
        const size = Math.min(0.42 + rand(rng) * 0.34, long - from);
        at = from + size;
        const g = size > 0.08 ? place(from + size / 2, size) : null;
        if (g) into.push(g);
      }
    };
    const bump = () => 0.34 + rand(rng) * 0.09;
    side(W, (x, size) => {
      const door = Math.abs(x) < 0.5 + size / 2 - 0.05 && y < BASE + 1.45;
      const window = windows.some((w) => Math.abs(x - w.x) < 0.3 + size / 2 - 0.05 && Math.abs(y - w.y) < 0.42);
      return door || window ? null : box(size - 0.035, rowHeight - 0.035, bump(), stone(), x, y, D - 0.16);
    });
    side(W, (x, size) => box(size - 0.035, rowHeight - 0.035, bump(), stone(), x, y, -D + 0.16));
    for (const s of [-1, 1])
      side(D - 0.3, (z, size) => box(bump(), rowHeight - 0.035, size - 0.035, stone(), s * (W - 0.16), y, z));
  }
  // The dark inside, seen through the holes.
  layers.forEach((list, i) => {
    const from = Math.ceil((i * rows) / count) * rowHeight;
    const to = Math.ceil(((i + 1) * rows) / count) * rowHeight - 0.06;
    list.push(box(W * 2 - 0.5, to - from, 0.06, "#2a2220", 0, BASE + (from + to) / 2, D - 0.42));
  });

  const top = BASE + height;
  const frame: BufferGeometry[] = [
    box(W * 2 + 0.5, 0.2, 0.2, PAINT.wood, 0, top + RISE - 0.06, 0),
    box(W * 2 + 0.3, 0.16, 0.2, PAINT.wood, 0, top + 0.06, D),
    box(W * 2 + 0.3, 0.16, 0.2, PAINT.wood, 0, top + 0.06, -D),
  ];
  const slope = Math.atan2(RISE, D);
  const length = Math.hypot(RISE, D);
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const g = box(0.16, 0.16, length + 0.1, PAINT.wood);
      g.rotateX(s * slope);
      frame.push(g.translate(-W + 0.1 + (i * (W * 2 - 0.2)) / 4, top + RISE / 2, (s * D) / 2));
    }
  for (const s of [-1, 1]) {
    const gable = new Shape();
    gable.moveTo(-D, 0);
    gable.lineTo(D, 0);
    gable.lineTo(0, RISE - 0.12);
    const g = new ExtrudeGeometry(gable, { depth: 0.24, bevelEnabled: false });
    frame.push(tint(g.rotateY(Math.PI / 2), PAINT.stone, s * (W - 0.14) - 0.12, top, 0));
  }

  const clay = shades(seed + 2, PAINT.clay, 0.3);
  const roof = Array.from({ length: tiles }, (_, k) => {
    const list: BufferGeometry[] = [];
    const wide = (W * 2 + 0.7) / tiles;
    const columns = Math.round(wide / 0.33);
    const rowsOfTiles = 5;
    const long = length + EAVES;
    for (const s of [-1, 1]) {
      const place = new Matrix4().makeRotationX(s * slope).setPosition(0, top + RISE + 0.1, 0);
      for (let c = 0; c < columns; c++)
        for (let r = 0; r < rowsOfTiles; r++) {
          const x = -W - 0.35 + k * wide + ((c + 0.5) * wide) / columns;
          const g = new CylinderGeometry(0.17, 0.2, long / rowsOfTiles + 0.08, 5, 1, true, -Math.PI / 2, Math.PI);
          // Lying on the slope with the round side up and the narrow end at the ridge.
          g.rotateX(-Math.PI / 2);
          if (s < 0) g.rotateY(Math.PI);
          const t = tint(g, clay(), x, 0.02 - r * 0.012, s * ((r + 0.5) * (long / rowsOfTiles)));
          list.push(t.applyMatrix4(place));
        }
      const under = box(wide, 0.06, long, "#7d3820", -W - 0.35 + (k + 0.5) * wide, -0.03, (s * long) / 2);
      list.push(under.applyMatrix4(place));
    }
    const ridge = new CylinderGeometry(0.2, 0.2, wide, 7, 1).rotateZ(Math.PI / 2);
    list.push(tint(ridge, clay(), -W - 0.35 + (k + 0.5) * wide, top + RISE + 0.13, 0));
    return merge(list);
  });
  return { base: merge(base), layers: layers.map(merge), frame: merge(frame), roof };
}

export const windowSpots = (tall: boolean): { x: number; y: number }[] =>
  tall
    ? [
        { x: -1.4, y: 1.3 },
        { x: 1.4, y: 1.3 },
        { x: -1.4, y: 2.8 },
        { x: 0, y: 2.8 },
        { x: 1.4, y: 2.8 },
      ]
    : [
        { x: -1.4, y: 1.4 },
        { x: 1.4, y: 1.4 },
      ];

/** One of the three doors, standing on y = 0 and looking at the viewer. */
export function doorShape(sign: number): BufferGeometry {
  const color = DOORS[sign] as string;
  const dark = shades(sign + 5, color, 0.16);
  return merge([
    ...[-0.36, -0.12, 0.12, 0.36].map((x) => box(0.22, 1.42, 0.12, dark(), x, 0.71, 0)),
    box(1.02, 0.1, 0.16, PAINT.cream, 0, 1.45, 0),
    box(0.08, 1.45, 0.16, PAINT.cream, -0.5, 0.72, 0),
    box(0.08, 1.45, 0.16, PAINT.cream, 0.5, 0.72, 0),
    tint(signShape(sign, 0.36), PAINT.cream, 0, 0.88, 0.075),
    tint(signShape(sign, 0.36).rotateY(Math.PI), PAINT.cream, 0, 0.88, -0.075),
    tint(new SphereGeometry(0.06, 6, 5), "#e8c35a", 0.34, 0.5, 0.09),
  ]);
}

/** What a family brings: shutters in the colour of the door, a chimney and flowers. */
export function trim(seed: number, tall: boolean, sign: number): BufferGeometry {
  const color = DOORS[sign] as string;
  const list: BufferGeometry[] = [];
  for (const w of windowSpots(tall)) {
    for (const s of [-1, 1]) {
      list.push(box(0.26, 0.78, 0.08, color, w.x + s * 0.45, w.y, FRONT + 0.06));
      for (let i = 0; i < 4; i++)
        list.push(box(0.2, 0.05, 0.03, PAINT.cream, w.x + s * 0.45, w.y - 0.27 + i * 0.18, FRONT + 0.11));
    }
    list.push(box(0.8, 0.1, 0.26, PAINT.cream, w.x, w.y - 0.42, FRONT + 0.08));
  }
  const top = BASE + wallHeight(tall) + RISE;
  list.push(box(0.5, 1, 0.5, PAINT.stone, 1.35, top + 0.05, -0.55));
  list.push(box(0.66, 0.14, 0.66, PAINT.clay, 1.35, top + 0.6, -0.55));
  const rng = createRng(seed + 9);
  const side = seed % 2 ? 1 : -1;
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    const r = 0.13 + rand(rng) * 0.14;
    list.push(
      tint(
        new SphereGeometry(r, 6, 5),
        i % 3 === 0 ? PAINT.leaf : i % 2 ? PAINT.bloom : "#dd5f97",
        side * (W + 0.02 - t * 1.0 + (rand(rng) - 0.5) * 0.5),
        BASE + 0.3 + t * (wallHeight(tall) - 0.3) + (rand(rng) - 0.5) * 0.3,
        FRONT + 0.1 + rand(rng) * 0.12,
      ),
    );
  }
  for (const s of [-1, 1]) {
    list.push(tint(new CylinderGeometry(0.2, 0.15, 0.34, 9), PAINT.clay, s * 0.82, BASE + 0.18, FRONT + 0.12));
    list.push(tint(new SphereGeometry(0.24, 7, 6), PAINT.leaf, s * 0.82, BASE + 0.48, FRONT + 0.12));
  }
  return merge(list);
}

/** Yellow light behind the windows. */
export function panes(tall: boolean): BufferGeometry {
  return merge(windowSpots(tall).map((w) => box(0.62, 0.74, 0.04, "#ffffff", w.x, w.y, D - 0.2)));
}

/** A finished house where people live already, as one geometry. */
export function oldHouse(seed: number, sign: number): BufferGeometry {
  const p = parts(seed, false);
  const door = doorShape(sign).translate(0, BASE, D - 0.05);
  return merge([p.base, ...p.layers, p.frame, ...p.roof, trim(seed, false, sign), door]);
}

/** One plot that is being built. */
export class House {
  readonly group = new Group();
  private readonly tall: boolean;
  private readonly layers: Mesh[];
  private readonly frame: Mesh;
  private readonly roof: Mesh[];
  private readonly door: Mesh;
  private readonly trim: Mesh;
  private readonly glass: Mesh;
  private readonly rubble: Mesh;
  private readonly ghost: LineSegments;
  private readonly glow = new MeshBasicMaterial({ color: "#26323a" });
  /** How far each part has settled, 0 to 1. */
  private readonly age = new Map<Mesh, number>();
  private lit = 0;
  wantLight = false;

  constructor(plot: Readonly<Plot>, seed: number, material: Material) {
    this.tall = plot.tall;
    const p = parts(seed, plot.tall);
    const mesh = (g: BufferGeometry) => {
      const m = new Mesh(g, material);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      return m;
    };
    mesh(p.base).castShadow = false;
    this.layers = p.layers.map(mesh);
    this.frame = mesh(p.frame);
    this.roof = p.roof.map(mesh);
    this.door = mesh(doorShape(plot.sign));
    this.door.position.set(0, BASE, D - 0.05);
    this.trim = mesh(trim(seed, plot.tall, plot.sign));
    this.rubble = mesh(rubblePile(seed));
    this.glass = new Mesh(panes(plot.tall), this.glow);
    this.group.add(this.glass);
    this.ghost = new LineSegments(ghostLines(plot.tall), GHOST.clone());
    this.group.add(this.ghost);
  }

  update(plot: Readonly<Plot>, dt: number, time: number, hammered: boolean): void {
    const { stage, have } = plot;
    this.rubble.visible = stage === STAGE.rubble;
    const loose = (at: number) => stage === at;
    this.layers.forEach((m, i) => {
      this.show(m, stage > STAGE.walls || (loose(STAGE.walls) && i < have), loose(STAGE.walls), i, dt);
    });
    this.show(this.frame, stage > STAGE.frame || (loose(STAGE.frame) && have > 0), loose(STAGE.frame), 1, dt);
    this.roof.forEach((m, i) => {
      this.show(m, stage > STAGE.roof || (loose(STAGE.roof) && i < have), loose(STAGE.roof), i, dt);
    });
    const done = stage === STAGE.done;
    this.show(this.door, done, false, 0, dt);
    this.show(this.trim, done, false, 0, dt);
    this.glass.visible = done;
    this.ghost.visible = !done;
    (this.ghost.material as LineBasicMaterial).opacity = 0.55 + 0.15 * Math.sin(time * 2.4);
    this.lit += ((this.wantLight ? 1 : 0) - this.lit) * Math.min(1, dt * 3);
    this.glow.color.setRGB(0.05 + this.lit * 1.3, 0.09 + this.lit * 0.72, 0.13 + this.lit * 0.16);
    const shake = hammered ? 0.03 : 0;
    this.group.scale.set(1 + shake * Math.sin(time * 38) * 0.4, 1 + shake * Math.sin(time * 38), 1);
  }

  /** New parts drop in. They sit a little crooked until somebody has hammered them down. */
  private show(m: Mesh, on: boolean, loose: boolean, i: number, dt: number): void {
    m.visible = on;
    if (!on) {
      this.age.set(m, 0);
      return;
    }
    const t = Math.min(1, (this.age.get(m) ?? 0) + dt * 3.2);
    this.age.set(m, t);
    const back = 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
    const lift = (1 - t) ** 2 * 1.6;
    m.scale.setScalar(Math.max(0.01, 0.6 + 0.4 * back));
    const crooked = loose ? 1 : 0;
    const { door } = this;
    m.position.y = (m === door ? BASE : 0) + lift + crooked * 0.05 * (i + 1);
    m.rotation.y += (crooked * (i % 2 ? 0.035 : -0.03) - m.rotation.y) * Math.min(1, dt * 14);
  }

  /** Height at which flames and smoke start. */
  get top(): number {
    return BASE + wallHeight(this.tall) + RISE * 0.6;
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose();
    });
    (this.ghost.material as Material).dispose();
    this.glow.dispose();
  }
}

const GHOST = new LineBasicMaterial({ color: "#fff6dd", transparent: true, opacity: 0.4 });

function ghostLines(tall: boolean): BufferGeometry {
  const h = wallHeight(tall);
  const shape = new Shape();
  shape.moveTo(-D - 0.2, 0);
  shape.lineTo(D + 0.2, 0);
  shape.lineTo(D + 0.2, h);
  shape.lineTo(0, h + RISE + 0.2);
  shape.lineTo(-D - 0.2, h);
  shape.closePath();
  const solid = new ExtrudeGeometry(shape, { depth: W * 2 + 0.4, bevelEnabled: false })
    .translate(0, BASE, -W - 0.2)
    .rotateY(Math.PI / 2);
  const lines = new EdgesGeometry(solid, 20);
  solid.dispose();
  return lines;
}

function rubblePile(seed: number): BufferGeometry {
  const rng = createRng(seed + 31);
  const grey = shades(seed + 4, "#8c7f6d", 0.35);
  const list: BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const a = rand(rng) * 7;
    const r = rand(rng) * 1.5;
    const size = 0.75 - r * 0.28 + rand(rng) * 0.25;
    const g = box(size, size * 0.8, size * 0.9, grey());
    g.rotateY(rand(rng) * 3).rotateX(rand(rng) * 0.8 - 0.4);
    list.push(g.translate(Math.cos(a) * r * 1.4, BASE + Math.max(0.2, 1.05 - r * 0.6), Math.sin(a) * r * 0.9));
  }
  return merge(list);
}
