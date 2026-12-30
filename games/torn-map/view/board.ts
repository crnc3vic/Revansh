import { damp, mix, STEP, seatLook } from "@gamerr/kit";
import { merge, tint } from "@gamerr/kit/clay";
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  Shape,
  ShapeGeometry,
  type Texture,
} from "three";
import { holder, type State } from "../sim/index.ts";
import { type Maze, middle, wallEnds } from "../sim/maze.ts";
import { RULES } from "../sim/rules.ts";
import { outline } from "./figures.ts";
import { MARGIN, names } from "./paper.ts";

const FRESH = new Color("#ff7a1f");
const DRY = new Color("#8b6a4b");

/** Lies on the table. */
const flat = <T extends BufferGeometry>(shape: T): T => {
  shape.rotateX(-Math.PI / 2);
  return shape;
};
const bar = (x1: number, z1: number, x2: number, z2: number, wide: number, color: string) =>
  tint(
    flat(new PlaneGeometry(Math.abs(x2 - x1) + (z1 === z2 ? 0 : wide), Math.abs(z2 - z1) + (x1 === x2 ? 0 : wide))),
    color,
    (x1 + x2) / 2,
    0,
    (z1 + z2) / 2,
  );
/** Sheets that lie on each other are drawn in this order. */
const above = (order: number) => ({ polygonOffset: true, polygonOffsetFactor: -order });
const paint = (order: number, opacity = 1) =>
  new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    opacity,
    ...above(order),
  });

/** The parchment of one maze. It shows whose map each part is, and only those walls and holes that somebody found. */
export class Board {
  readonly group = new Group();
  private readonly paper: MeshBasicMaterial;
  private readonly zones = new Group();
  private readonly tints = paint(1);
  private readonly shapes = paint(3);
  private readonly strokes: InstancedMesh;
  private readonly lit: InstancedMesh;
  private readonly holes: Mesh[];
  private readonly arrow: Mesh;
  private readonly one = new Object3D();
  private readonly color = new Color();
  private readonly ends: { x: number; z: number; turn: number }[];
  private held = "";
  private strong = 1;
  private bright = 0;

  private readonly maze: Maze;

  private readonly label: (seat: number) => string;
  private readonly font: string;
  private readonly written = new MeshBasicMaterial({ transparent: true, depthWrite: false, ...above(4) });

  /** `label` is what stands in the zone of this seat. */
  constructor(maze: Maze, parchment: Texture, brush: Texture, label: (seat: number) => string, font: string) {
    this.label = label;
    this.font = font;
    this.maze = maze;
    const { w, h } = maze;
    this.paper = new MeshBasicMaterial({ map: parchment, transparent: true });
    const sheet = new Mesh(flat(new PlaneGeometry(w + 2 * MARGIN, h + 2 * MARGIN)), this.paper);
    sheet.position.set(w / 2, 0, h / 2);
    sheet.renderOrder = 1;
    const lines = new Mesh(this.lines(), paint(2));
    lines.renderOrder = 3;

    const top = middle(maze, maze.exit);
    const sign = new Shape();
    for (const [i, [x, y]] of [
      [0, 0.3],
      [0.27, 0],
      [0.1, 0],
      [0.1, -0.28],
      [-0.1, -0.28],
      [-0.1, 0],
      [-0.27, 0],
    ].entries()) {
      if (i === 0) sign.moveTo(x as number, y as number);
      else sign.lineTo(x as number, y as number);
    }
    this.arrow = new Mesh(tint(flat(new ShapeGeometry(sign)), "#d2551c"), paint(4, 0.9));
    this.arrow.position.set(top.x, 0.004, top.y);
    this.arrow.renderOrder = 8;

    const count = maze.walls.length;
    const stroke = flat(new PlaneGeometry(1.1, 0.17));
    this.strokes = new InstancedMesh(
      stroke,
      new MeshBasicMaterial({
        map: brush,
        transparent: true,
        depthWrite: false,
        ...above(5),
      }),
      count,
    );
    this.strokes.renderOrder = 6;
    const box = new BoxGeometry(1.06, 0.4, 0.09).toNonIndexed();
    box.translate(0, 0.2, 0);
    const at = box.getAttribute("position");
    const glow = new Float32Array(at.count * 3);
    const [low, high] = [new Color("#d2440a"), new Color("#ffc25c")];
    for (let i = 0; i < at.count; i++)
      low
        .clone()
        .lerp(high, at.getY(i) / 0.4)
        .toArray(glow, i * 3);
    box.setAttribute("color", new Float32BufferAttribute(glow, 3));
    this.lit = new InstancedMesh(box, new MeshBasicMaterial({ vertexColors: true }), 40);
    this.strokes.count = this.lit.count = 0;
    this.strokes.frustumCulled = this.lit.frustumCulled = false;
    this.strokes.setColorAt(0, DRY);
    this.ends = maze.walls.map((_, wall) => {
      const [x1, y1, x2, y2] = wallEnds(maze, wall);
      const tilt = (mix(wall, 5) - 0.5) * 0.05;
      return { x: (x1 + x2) / 2, z: (y1 + y2) / 2, turn: (x1 === x2 ? Math.PI / 2 : 0) + tilt };
    });

    this.holes = maze.holes.map((cell, n) => {
      const spot = middle(maze, cell);
      const hole = new Mesh(tornHole(n), paint(4));
      hole.position.set(spot.x, 0.003, spot.y);
      hole.renderOrder = 8;
      hole.visible = false;
      return hole;
    });
    this.group.add(sheet, this.zones, lines, this.arrow, this.strokes, this.lit, ...this.holes);
  }

  update(state: Readonly<State>, dt: number, time: number): void {
    const held = this.maze.zones.map((z) => holder(state, z)).join();
    if (held !== this.held) this.hand(state, held);
    const looking = state.phase === "look";
    this.strong += ((looking ? 1 : 0) - this.strong) * damp(3, dt);
    this.tints.opacity = 0.17 + this.strong * 0.14;
    this.shapes.opacity = 0.42 + this.strong * (0.46 + Math.sin(time * 5) * 0.07);

    const ended = state.phase === "won" || state.phase === "lost" || state.phase === "over";
    const aim = !ended ? 0.74 : state.time > 0 ? 1 : 0.16;
    this.bright += (aim - this.bright) * damp(aim < 0.3 ? 1.6 : 3, dt);
    this.paper.color.setRGB(this.bright, this.bright * 0.93, this.bright * 0.84);

    const pulse = 0.5 + 0.5 * Math.sin(time * (state.doorOpen ? 9 : 3.2));
    this.arrow.position.z = middle(this.maze, this.maze.exit).y - pulse * 0.12;
    this.arrow.scale.setScalar(state.doorOpen ? 1.25 : 1);
    this.walls(state);
    this.holes.forEach((hole, n) => {
      if (!state.found.includes(n)) return;
      hole.scale.setScalar(hole.visible ? Math.min(1, hole.scale.x + dt * 6) : 0.1);
      hole.visible = true;
    });
  }

  private walls(state: Readonly<State>): void {
    const { one } = this;
    let strokes = 0;
    let lit = 0;
    state.bumped.forEach((when, wall) => {
      if (when < 0) return;
      const { x, z, turn } = this.ends[wall] as Board["ends"][number];
      const age = (state.tick - when) * STEP;
      one.position.set(x, 0.005, z);
      one.rotation.set(0, turn, 0);
      one.scale.set(Math.min(1, 0.2 + age * 7), 1, 1);
      one.updateMatrix();
      this.strokes.setMatrixAt(strokes, one.matrix);
      this.color.copy(FRESH).lerp(DRY, Math.min(1, Math.max(0, age - RULES.lit) / 0.8));
      this.strokes.setColorAt(strokes++, this.color);
      if (age > RULES.lit || lit >= 40) return;
      // Jumps up, stands, and sinks back into the paper.
      const up = Math.min(1, age / 0.09) * (1 + 0.35 * Math.exp(-age * 9) * Math.cos(age * 26));
      one.scale.set(1, Math.max(0.02, up * Math.min(1, (RULES.lit - age) / 0.45)), 1);
      one.updateMatrix();
      this.lit.setMatrixAt(lit++, one.matrix);
    });
    this.strokes.count = strokes;
    this.lit.count = lit;
    this.strokes.instanceMatrix.needsUpdate = this.lit.instanceMatrix.needsUpdate = true;
    if (this.strokes.instanceColor) this.strokes.instanceColor.needsUpdate = true;
  }

  /** Paints whose piece each part is. Happens again only when a piece is handed on. */
  private hand(state: Readonly<State>, held: string): void {
    this.held = held;
    this.zones.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.zones.clear();
    const [floors, signs]: [BufferGeometry[], BufferGeometry[]] = [[], []];
    for (const z of this.maze.zones) {
      const seat = holder(state, z);
      const { color } = seatLook(seat);
      const [x, y] = [z.x + z.w / 2, z.y + z.h / 2];
      floors.push(tint(flat(new PlaneGeometry(z.w, z.h)), color, x, 0, y));
      const size = Math.min(z.w, z.h) * 0.36;
      signs.push(
        tint(flat(new ShapeGeometry(outline(seat, size + 0.07))), "#4a3324", x, 0, y),
        tint(flat(new ShapeGeometry(outline(seat, size))), color, x, 0.001, y),
      );
    }
    const floor = new Mesh(merge(floors), this.tints);
    floor.position.y = 0.001;
    floor.renderOrder = 2;
    const sign = new Mesh(merge(signs), this.shapes);
    sign.position.y = 0.002;
    sign.renderOrder = 4;
    const { w, h, zones } = this.maze;
    this.written.map?.dispose();
    this.written.map = names(
      w,
      h,
      this.font,
      zones.map((z) => ({ ...z, text: this.label(holder(state, z)) })),
    );
    this.written.needsUpdate = true;
    const words = new Mesh(flat(new PlaneGeometry(w, h)), this.written);
    words.position.set(w / 2, 0.003, h / 2);
    words.renderOrder = 8;
    this.zones.add(floor, sign, words);
  }

  /** The frame, a dot in every square, and dashes between the zones. */
  private lines(): BufferGeometry {
    const { w, h, zones, exit } = this.maze;
    const ink = "#4a3324";
    const door = exit % w;
    const parts: BufferGeometry[] = [
      bar(0, 0, door, 0, 0.07, ink),
      bar(door + 1, 0, w, 0, 0.07, ink),
      bar(0, h, w, h, 0.07, ink),
      bar(0, 0, 0, h, 0.07, ink),
      bar(w, 0, w, h, 0.07, ink),
    ];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) parts.push(tint(flat(new CircleGeometry(0.035, 8)), "#6b4c33", x + 0.5, 0, y + 0.5));
    for (const z of zones) {
      if (z.x > 0)
        for (let y = z.y; y < z.y + z.h; y += 0.25) parts.push(bar(z.x, y + 0.05, z.x, y + 0.17, 0.045, ink));
      if (z.y > 0)
        for (let x = z.x; x < z.x + z.w; x += 0.25) parts.push(bar(x + 0.05, z.y, x + 0.17, z.y, 0.045, ink));
    }
    return merge(parts);
  }

  dispose(): void {
    this.written.map?.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
  }
}

/** A hole in the paper, with the torn flaps around it. */
function tornHole(n: number): BufferGeometry {
  const flap = new Shape();
  const count = 22;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = i % 2 ? 0.37 : 0.42 + mix(n, i, 3) * 0.09;
    if (i === 0) flap.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else flap.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return merge([
    tint(flat(new ShapeGeometry(flap)), "#fbecc8"),
    tint(flat(new CircleGeometry(0.35, 26)), "#54331e", 0, 0.001, 0),
    tint(flat(new CircleGeometry(0.31, 26)), "#120b0c", 0, 0.002, 0.03),
    tint(flat(new RingGeometry(0.2, 0.215, 24)), "#3a2a35", 0, 0.003, 0.06),
    tint(flat(new RingGeometry(0.1, 0.112, 20)), "#2c2030", 0, 0.004, 0.09),
  ]);
}
