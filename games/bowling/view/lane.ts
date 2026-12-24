import { damp, seatLook } from "@gamerr/kit";
import {
  BufferGeometry,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  type Texture,
} from "three";
import { bow } from "../sim/index.ts";
import { PINS, RULES } from "../sim/rules.ts";
import { ROOM } from "./paint.ts";

/**
 * The boards are a mirror. Before anything solid, the carpet is drawn, then a dark layer in the shape of the
 * boards, then pins and balls upside down, and last the boards themselves, which let some of that through.
 */
export const ORDER = { floor: -4, under: -3, mirror: -2, boards: -1 };

export const LANE_FROM = -0.02;
export const LANE_TO = PINS.pit - 0.05;
const PARTS = 44;
const HALF = RULES.halfWidth;
/** The outside of the coloured rail, from the middle of the lane. */
export const RAIL = HALF + 0.26;

/** Across the lane beside the boards: distance from the middle, height and colour. */
const EDGE: [number, number, string][] = [
  [HALF, 0, "#2a1410"],
  [HALF + 0.015, -0.08, "#2a1410"],
  [HALF + 0.06, -0.12, "#3a2420"],
  [HALF + 0.14, -0.12, "#3a2420"],
  [HALF + 0.185, -0.05, "#2a1410"],
  [HALF + 0.19, 0.05, "player"],
  [RAIL - 0.01, 0.05, "player"],
  [RAIL, -0.1, "#20100e"],
];

/** One lane of glossy boards between two gutters. It really bends: every row of corners moves sideways. */
export class Lane {
  readonly group = new Group();
  private readonly parts: { geometry: BufferGeometry; still: Float32Array; z: Float32Array }[] = [];
  private bend = 0;
  private speed = 0;
  private drawn = Number.NaN;

  constructor(seat: number, x: number, boards: Texture, glossy: boolean) {
    this.group.position.x = x;
    const flat = () =>
      strip(
        [
          [-HALF, 0, "#ffffff"],
          [HALF, 0, "#ffffff"],
        ],
        seat,
      );
    const top = new Mesh(flat(), new MeshPhongMaterial({ map: boards, shininess: 70, specular: "#6b5237" }));
    const meshes: Mesh[] = [top];
    if (glossy) {
      top.renderOrder = ORDER.boards;
      // Custom blending keeps the boards among the solid things, which are drawn first.
      Object.assign(top.material, { opacity: 0.74, blending: CustomBlending });
      const under = new Mesh(flat(), new MeshBasicMaterial({ color: "#8a5226", depthTest: false, depthWrite: false }));
      under.renderOrder = ORDER.under;
      meshes.push(under);
    }
    const left = [...EDGE].reverse().map(([far, y, c]): [number, number, string] => [-far, y, c]);
    const sides = new Mesh(
      joined(strip(left, seat), strip(EDGE, seat)),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    top.receiveShadow = sides.receiveShadow = true;
    for (const mesh of [...meshes, sides]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
      const at = mesh.geometry.getAttribute("position") as Float32BufferAttribute;
      at.setUsage(DynamicDrawUsage);
      const still = new Float32Array(at.count);
      const z = new Float32Array(at.count);
      for (let i = 0; i < at.count; i++) {
        still[i] = at.getX(i);
        z[i] = bow(-at.getZ(i));
      }
      this.parts.push({ geometry: mesh.geometry, still, z });
    }
  }

  /** Swings to its new bend like a spring, and shows how it is bent now. */
  update(wanted: number, dt: number, calm: boolean): number {
    if (calm) this.bend += (wanted - this.bend) * damp(8, dt);
    else {
      // Small parts, so that a slow picture does not make the spring explode.
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        this.speed += ((wanted - this.bend) * 130 - this.speed * 11) * h;
        this.bend += this.speed * h;
      }
    }
    if (Math.abs(this.bend - this.drawn) > 0.0005 || Number.isNaN(this.drawn)) {
      this.drawn = this.bend;
      for (const { geometry, still, z } of this.parts) {
        const at = geometry.getAttribute("position") as Float32BufferAttribute;
        for (let i = 0; i < still.length; i++) at.setX(i, (still[i] as number) + this.bend * (z[i] as number));
        at.needsUpdate = true;
      }
    }
    return this.bend;
  }
}

/** A long strip with the given cross-section. */
function strip(across: [number, number, string][], seat: number): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const tone = new Color();
  const n = across.length;
  for (let i = 0; i <= PARTS; i++) {
    const share = i / PARTS;
    const z = LANE_FROM + (LANE_TO - LANE_FROM) * share;
    across.forEach(([x, y, c], k) => {
      position.push(x, y, -z);
      tone.set(c === "player" ? seatLook(seat).color : c);
      if (c === "player") tone.lerp(new Color(ROOM.dark), 0.18);
      color.push(tone.r, tone.g, tone.b);
      uv.push(k / (n - 1), share);
      if (i === PARTS || k === n - 1) return;
      const a = i * n + k;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function joined(a: BufferGeometry, b: BufferGeometry): BufferGeometry {
  const out = new BufferGeometry();
  for (const name of ["position", "normal", "color"] as const) {
    const [p, q] = [a.getAttribute(name), b.getAttribute(name)];
    out.setAttribute(name, new Float32BufferAttribute([...p.array, ...q.array], 3));
  }
  const shift = a.getAttribute("position").count;
  out.setIndex([...(a.index?.array ?? []), ...[...(b.index?.array ?? [])].map((i) => i + shift)]);
  return out;
}
