import { clamp, createRng, type Rng, rand, randRange } from "@gamerr/kit";
import {
  BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import type { Mountain } from "../sim/sections.ts";
import type { Prop } from "./drawings.ts";
import { BANDS, type Band, bandAt, INK } from "./palette.ts";
import { Quads, type Sheet } from "./sheet.ts";

/** Which band of the climb a place belongs to: 0 meadow, 1 rock, 2 snow, and everything between. */
export function bandOf(m: Mountain, x: number): number {
  const { flags } = m;
  const count = flags.length - 1;
  let at = 0;
  for (let i = 0; i < count; i++) {
    const a = (flags[i] as { x: number }).x;
    const b = (flags[i + 1] as { x: number }).x;
    if (x >= a) at = i + clamp((x - a) / (b - a), 0, 1);
  }
  return clamp((at / count) * 2.8 - 0.4, 0, BANDS.length - 1);
}

/** Coloured triangles without any texture. */
class Paper {
  private readonly position: number[] = [];
  private readonly color: number[] = [];

  tri(p: readonly number[], z: number, colors: readonly Color[]): void {
    for (let i = 0; i < 3; i++) {
      this.position.push(p[i * 2] as number, p[i * 2 + 1] as number, z);
      const c = colors[i % colors.length] as Color;
      this.color.push(c.r, c.g, c.b);
    }
  }

  /** Corners go around: bottom left, bottom right, top right, top left. */
  quad(p: readonly number[], z: number, low: Color, high: Color = low): void {
    const [ax, ay, bx, by, cx, cy, dx, dy] = p as [number, number, number, number, number, number, number, number];
    this.tri([ax, ay, bx, by, cx, cy], z, [low, low, high]);
    this.tri([ax, ay, cx, cy, dx, dy], z, [low, high, high]);
  }

  /** A strip that leads away from us. */
  shelf(x0: number, x1: number, y: number, depth: number, color: Color): void {
    for (const [x, z] of [
      [x0, 0],
      [x1, 0],
      [x1, -depth],
      [x0, 0],
      [x1, -depth],
      [x0, -depth],
    ] as const) {
      this.position.push(x, y, z);
      this.color.push(color.r, color.g, color.b);
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.position, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.color, 3));
    return g;
  }
}

const ROWS = [0, 1.7, 3.9, 6.8, 10.5, 16, 30];
const DEPTH = 4;
const ink = new Color(INK);

/** All rock of the climb: facets in three inks that sink into the mist, with a cap of grass, heather or snow. */
export function buildRock(m: Mountain): Mesh {
  const paper = new Paper();
  const rng = createRng(11);
  const mist = new Color();
  const tones: ((b: Band) => string)[] = [(b) => b.light, (b) => b.mid, (b) => b.dark];
  m.rocks.forEach((rock, index) => {
    const { x0, x1, top } = rock;
    const left = m.rocks[index - 1];
    const right = m.rocks[index + 1];
    const openLeft = !left || left.x1 < x0 - 0.01 || left.top < top - 0.01;
    const openRight = !right || right.x0 > x1 + 0.01 || right.top < top - 0.01;
    const columns = Math.max(1, Math.round((x1 - x0) / 1.9));
    // One grid of loose points. Each cell between them is one facet.
    const grid = ROWS.map((down, row) =>
      Array.from({ length: columns + 1 }, (_, c) => {
        const edge = c === 0 || c === columns;
        return [
          x0 + ((x1 - x0) * c) / columns + (edge || row === 0 ? 0 : randRange(rng, -0.6, 0.6)),
          top - down + (row === 0 ? 0 : randRange(rng, -0.7, 0.7)),
        ] as const;
      }),
    );
    for (let row = 0; row < ROWS.length - 1; row++) {
      for (let c = 0; c < columns; c++) {
        const [a, b] = [grid[row + 1]?.[c], grid[row + 1]?.[c + 1]] as [readonly number[], readonly number[]];
        const [d, e] = [grid[row]?.[c], grid[row]?.[c + 1]] as [readonly number[], readonly number[]];
        const middle = ((a[0] as number) + (b[0] as number)) / 2;
        const band = bandOf(m, middle);
        bandAt(band, (t) => t.mist, mist);
        // The sun stands on the left: faces towards it are light.
        const side = c / columns + rand(rng) * 0.7;
        const tone = side < 0.5 ? 0 : side < 1 ? 1 : 2;
        const other = Math.min(2, tone + 1);
        const fade = (r: number) => clamp((ROWS[r] as number) / 12, 0, 1) ** 1.2;
        const paint = (t: number, r: number) =>
          bandAt(band, tones[t] as (b: Band) => string, new Color()).lerp(mist, fade(r));
        const [low, high] = [paint(tone, row + 1), paint(tone, row)];
        const [low2, high2] = [paint(other, row + 1), paint(other, row)];
        if (rand(rng) < 0.5) {
          paper.tri([...a, ...b, ...e] as number[], 0, [low, low, high]);
          paper.tri([...a, ...e, ...d] as number[], 0, [low2, high2, high2]);
        } else {
          paper.tri([...a, ...b, ...d] as number[], 0, [low, low, high]);
          paper.tri([...b, ...e, ...d] as number[], 0, [low2, high2, high2]);
        }
      }
    }
    cap(paper, m, rng, x0, x1, top);
    // Printed outline.
    const line = 0.09;
    paper.quad([x0, top - line, x1, top - line, x1, top, x0, top], 0.03, ink);
    const under = new Color();
    for (const [open, x, w] of [
      [openLeft, x0, line],
      [openRight, x1 - line, line],
    ] as const) {
      if (!open) continue;
      bandAt(bandOf(m, x), (b) => b.mist, under);
      paper.quad([x, top - 11, x + w, top - 11, x + w, top, x, top], 0.03, under, ink);
    }
  });
  return new Mesh(paper.build(), new MeshBasicMaterial({ vertexColors: true }));
}

function cap(paper: Paper, m: Mountain, rng: Rng, x0: number, x1: number, top: number): void {
  const band = bandOf(m, (x0 + x1) / 2);
  const light = bandAt(band, (b) => b.top, new Color());
  const dark = bandAt(band, (b) => b.topDark, new Color());
  paper.shelf(x0, x1, top, DEPTH, light.clone().lerp(new Color("#ffffff"), 0.22));
  const steps = Math.max(1, Math.round((x1 - x0) / 0.55));
  let deep = randRange(rng, 0.25, 0.5);
  for (let i = 0; i < steps; i++) {
    const a = x0 + ((x1 - x0) * i) / steps;
    const b = x0 + ((x1 - x0) * (i + 1)) / steps;
    const next = i % 2 === 0 ? randRange(rng, 0.55, 0.95) : randRange(rng, 0.25, 0.45);
    paper.quad([a, top - deep - 0.13, b, top - next - 0.13, b, top, a, top], 0.01, dark);
    paper.quad([a, top - deep, b, top - next, b, top, a, top], 0.02, light);
    deep = next;
  }
}

/** Trees, huts, stones and thorns: everything that never moves, in two sheets of paper behind and in front. */
export function buildScenery(m: Mountain, sheet: Sheet<Prop>): { back: BufferGeometry; front: BufferGeometry } {
  const rng = createRng(29);
  const back = new Quads();
  const front = new Quads();
  const taken = (x: number) =>
    m.hay.some((h) => Math.abs(h.x - x) < 1.6) || m.flags.some((f) => Math.abs(f.x - x) < 1.2);
  for (const r of m.rocks) {
    const thorny = m.thorns.some((t) => t.x0 === r.x0);
    for (let x = r.x0 + 0.7; x < r.x1 - 0.5; x += randRange(rng, 0.9, 2.6)) {
      if (thorny || taken(x) || x > m.end - 14) continue;
      const band = bandOf(m, x);
      const dice = rand(rng);
      const z = -randRange(rng, 0.8, 3.4);
      if (band < 1.25 && dice < 0.34 - band * 0.12) sheet.add(back, "pine", x, r.top, z, randRange(rng, 0.75, 1.15));
      else if (band > 1.3 && dice < 0.3) sheet.add(back, "snowPine", x, r.top, z, randRange(rng, 0.75, 1.15));
      else if (dice < 0.48) sheet.add(back, "boulder", x, r.top, z, randRange(rng, 0.5, 1));
      else if (band < 0.9 && dice < 0.8)
        sheet.add(front, dice < 0.64 ? "flower" : "tuft", x, r.top, 0.05, randRange(rng, 0.7, 1));
      else if (band < 0.7 && dice > 0.95 && r.x1 - r.x0 > 5 && x > r.x0 + 2 && x < r.x1 - 2)
        sheet.add(back, "chalet", x, r.top, -3.2, 1);
    }
  }
  for (const t of m.thorns) {
    const count = Math.max(1, Math.round((t.x1 - t.x0) / 0.75));
    for (let i = 0; i < count; i++) {
      const x = t.x0 + ((t.x1 - t.x0) * (i + 0.5)) / count;
      sheet.add(front, "thorns", x, t.y, 0.08 + i * 0.002, (t.x1 - t.x0) / count / 1.05, 0.95 + (i % 2) * 0.2);
    }
  }
  const last = m.flags.at(-1) as { y: number };
  sheet.add(back, "station", m.end - 7.4, last.y, -1.5, 1.15);
  sheet.add(back, "snowPine", m.end - 13, last.y, -2, 1.1);
  sheet.add(back, "snowPine", m.end - 1.6, last.y, -2.6, 0.9);
  return { back: back.build(), front: front.build() };
}

const WIDE = 170;

/** Sky, sun and three ranges far away. They change ink while the herd climbs. */
export class Distance {
  readonly group = new Group();
  private readonly sky: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly sun: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly ranges: { mesh: Mesh<BufferGeometry, MeshBasicMaterial>; index: number }[] = [];
  private band = -1;

  constructor() {
    this.sky = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        uniforms: { a: { value: new Color() }, b: { value: new Color() } },
        vertexShader:
          "varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        // Broad steps, as if printed with a few rollers of ink.
        fragmentShader:
          "uniform vec3 a; uniform vec3 b; varying float h; void main(){ float s = floor(h * 11.) / 10.; gl_FragColor = vec4(mix(b, a, smoothstep(.12, .95, s)), 1.); \n#include <colorspace_fragment>\n }",
        depthWrite: false,
      }),
    );
    this.sky.renderOrder = -10;
    this.sky.scale.set(150, 84, 1);
    this.sky.position.z = -200;
    this.sun = new Mesh(new CircleGeometry(7.5, 48), new MeshBasicMaterial({ depthWrite: false }));
    this.sun.renderOrder = -9;
    this.sun.position.z = -190;
    this.group.add(this.sky, this.sun);
    [-165, -105, -55].forEach((z, index) => {
      const mesh = new Mesh(range(index), new MeshBasicMaterial({ vertexColors: true, depthWrite: false }));
      mesh.renderOrder = -8 + index;
      mesh.position.z = z;
      this.ranges.push({ mesh, index });
      this.group.add(mesh);
    });
  }

  update(x: number, y: number, band: number, progress: number): void {
    this.sky.position.set(x, y, -200);
    // The sun goes down while the herd goes up.
    this.sun.position.set(x - 24 + progress * 14, y + 20 - progress * 23, -190);
    for (const { mesh, index } of this.ranges) {
      mesh.position.x = Math.round(x / WIDE) * WIDE;
      mesh.position.y = y - 13 + index * 1.2 - progress * (3 + index * 5);
    }
    if (Math.abs(band - this.band) < 0.004) return;
    this.band = band;
    const { a, b } = this.sky.material.uniforms as { a: { value: Color }; b: { value: Color } };
    bandAt(band, (t) => t.sky[0], a.value);
    bandAt(band, (t) => t.sky[1], b.value);
    bandAt(band, (t) => t.sun, this.sun.material.color);
    for (const { mesh, index } of this.ranges) bandAt(band, (t) => t.far[index as 0 | 1 | 2], mesh.material.color);
  }
}

/** One range of peaks: a light side, a shadow side and a jagged cap of snow. It repeats after `WIDE`. */
function range(index: number): BufferGeometry {
  const paper = new Paper();
  const rng = createRng(71 + index * 13);
  const grey = (v: number) => new Color().setRGB(v, v, v);
  const count = [9, 11, 14][index] as number;
  const tall = [27, 17, 9][index] as number;
  const peaks = Array.from({ length: count }, (_, i) => ({
    x: ((i + randRange(rng, -0.25, 0.25)) * WIDE) / count,
    h: tall * randRange(rng, 0.6, 1.1),
    w: (WIDE / count) * randRange(rng, 0.85, 1.25),
    lean: randRange(rng, -0.12, 0.18),
  })).sort((a, b) => b.h - a.h);
  for (const copy of [-WIDE, 0, WIDE]) {
    for (const p of peaks) {
      const x = copy + p.x;
      const foot = -45;
      const slope = p.w / p.h;
      const at = (h: number, side: number) => x + side * slope * (p.h - h);
      const ridge = (h: number) => x + p.lean * slope * (p.h - h) * 1.6;
      paper.tri([at(foot, -1), foot, ridge(foot), foot, x, p.h], 0, [grey(1)]);
      paper.tri([ridge(foot), foot, at(foot, 1), foot, x, p.h], 0, [grey(0.8)]);
      if (index === 2) continue;
      const s = p.h * 0.66;
      paper.tri([at(s - 1.4, -1), s - 1.4, at(s, -0.35), s, x, p.h], 0, [grey(1.32)]);
      paper.tri([at(s, -0.35), s, ridge(s - 2.4), s - 2.4, x, p.h], 0, [grey(1.32)]);
      paper.tri([ridge(s - 2.4), s - 2.4, at(s + 0.6, 0.5), s + 0.6, x, p.h], 0, [grey(1.06)]);
      paper.tri([at(s + 0.6, 0.5), s + 0.6, at(s - 1.8, 1), s - 1.8, x, p.h], 0, [grey(1.06)]);
    }
  }
  return paper.build();
}
