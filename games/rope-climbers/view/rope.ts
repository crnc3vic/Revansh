import { clamp } from "@gamerr/kit";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import type { State } from "../sim/index.ts";
import { ropeWay, wayLength } from "../sim/rope.ts";
import type { Mountain, Spot } from "../sim/sections.ts";
import { INK } from "./palette.ts";

const PIECES = 18;
const HALF = 0.13;
const FLOOR = 0.12;

/** Every rope of the herd as one striped ribbon each, all in one mesh. A loose rope sags, a tight one trembles. */
export class Ropes {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly position: BufferAttribute;
  private readonly uv: BufferAttribute;
  private readonly color: BufferAttribute;
  private readonly points: Spot[] = Array.from({ length: PIECES + 1 }, () => ({ x: 0, y: 0 }));

  constructor(count: number) {
    const rows = Math.max(1, count) * (PIECES + 1) * 2;
    this.position = new BufferAttribute(new Float32Array(rows * 3), 3).setUsage(DynamicDrawUsage);
    this.uv = new BufferAttribute(new Float32Array(rows * 2), 2).setUsage(DynamicDrawUsage);
    this.color = new BufferAttribute(new Float32Array(rows * 3), 3).setUsage(DynamicDrawUsage);
    const index: number[] = [];
    for (let r = 0; r < count; r++) {
      for (let i = 0; i < PIECES; i++) {
        const a = (r * (PIECES + 1) + i) * 2;
        index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("uv", this.uv);
    geometry.setAttribute("color", this.color);
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, new MeshBasicMaterial({ map: twist(), vertexColors: true, side: 2 }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  update(
    state: Readonly<State>,
    m: Mountain,
    time: number,
    ground: (x: number, y: number) => number,
    ahead: number,
  ): void {
    const { goats, ropes } = state;
    ropes.forEach((rope, r) => {
      const a = goats[r];
      const b = goats[r + 1];
      if (!a || !b) return;
      const way = ropeWay(m, ahead > 0 ? moved(a, ahead) : a, ahead > 0 ? moved(b, ahead) : b);
      const length = Math.max(0.01, wayLength(way));
      const slack = Math.max(0, rope.rest - length);
      const sag = Math.min(1.5, Math.sqrt(slack * length) * 0.55 + slack * 0.12);
      const tight = clamp((rope.stretch + 0.05) * 1.6, 0, 1);
      this.spread(way, length);
      for (let i = 0; i <= PIECES; i++) {
        const p = this.points[i] as Spot;
        const t = i / PIECES;
        const arc = 4 * t * (1 - t);
        p.y -= sag * arc;
        if (tight > 0.2) p.y += Math.sin(time * 70 + t * 19) * 0.035 * tight * arc;
        // A loose rope lies on the ground and not inside it.
        if (slack > 0) p.y = Math.max(p.y, ground(p.x, p.y + sag * arc) + FLOOR);
      }
      for (let i = 0; i <= PIECES; i++) {
        const p = this.points[i] as Spot;
        const from = this.points[Math.max(0, i - 1)] as Spot;
        const to = this.points[Math.min(PIECES, i + 1)] as Spot;
        const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const nx = (-(to.y - from.y) / d) * HALF;
        const ny = ((to.x - from.x) / d) * HALF;
        const at = (r * (PIECES + 1) + i) * 2;
        this.position.setXYZ(at, p.x + nx, p.y + ny, 0.3);
        this.position.setXYZ(at + 1, p.x - nx, p.y - ny, 0.3);
        const u = (i / PIECES) * RULE;
        this.uv.setXY(at, u, 1);
        this.uv.setXY(at + 1, u, 0);
        // It glows red before it pulls a goat off its feet.
        for (const k of [at, at + 1]) this.color.setXYZ(k, 1, 1 - tight * 0.62, 1 - tight * 0.72);
      }
    });
    this.position.needsUpdate = this.uv.needsUpdate = this.color.needsUpdate = true;
  }

  /** Evenly spaced points along the way. */
  private spread(way: readonly Spot[], length: number): void {
    let leg = 0;
    let before = 0;
    for (let i = 0; i <= PIECES; i++) {
      const target = (i / PIECES) * length;
      for (;;) {
        const a = way[leg] as Spot;
        const b = way[leg + 1] as Spot;
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (target > before + d && leg < way.length - 2) {
          before += d;
          leg++;
          continue;
        }
        const t = d > 0 ? clamp((target - before) / d, 0, 1) : 0;
        const p = this.points[i] as Spot;
        p.x = a.x + (b.x - a.x) * t;
        p.y = a.y + (b.y - a.y) * t;
        break;
      }
    }
  }
}

/** Stripes on one rope. */
const RULE = 7;

const moved = <G extends { x: number; y: number; vx: number; vy: number }>(g: G, ahead: number): G => ({
  ...g,
  x: g.x + g.vx * ahead,
  y: g.y + g.vy * ahead,
});

function twist(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 32;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.fillStyle = "#fff4d6";
  c.fillRect(0, 0, 64, 32);
  c.fillStyle = "#e2a23f";
  for (const x of [-64, 0, 64]) {
    c.beginPath();
    c.moveTo(x + 8, 32);
    c.lineTo(x + 36, 32);
    c.lineTo(x + 60, 0);
    c.lineTo(x + 32, 0);
    c.fill();
  }
  c.fillStyle = INK;
  c.fillRect(0, 0, 64, 7);
  c.fillRect(0, 25, 64, 7);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  return texture;
}
