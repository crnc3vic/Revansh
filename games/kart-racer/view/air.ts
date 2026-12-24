import { seatLook } from "@gamerr/kit";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";
import type { Kart } from "../sim/index.ts";
import type { Road } from "../sim/roads.ts";
import { RULES } from "../sim/rules.ts";
import { place } from "./place.ts";

const LINKS = 15;
const LINES = 3;
const PARTS = 8;

function strips(count: number, parts: number): { geometry: BufferGeometry; position: BufferAttribute } {
  const geometry = new BufferGeometry();
  const points = count * (parts + 1) * 2;
  const position = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
  const index: number[] = [];
  for (let k = 0; k < count; k++) {
    for (let i = 0; i < parts; i++) {
      const a = (k * (parts + 1) + i) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  geometry.setAttribute("position", position);
  geometry.setIndex(index);
  return { geometry, position };
}

/** All scarves in one mesh. The length shows how much boost a kart has. */
export class Scarves {
  readonly mesh: Mesh;
  private readonly position: BufferAttribute;
  private readonly piece: BufferAttribute;
  private readonly material: ShaderMaterial;
  private readonly length: number[];

  constructor(karts: readonly Kart[]) {
    const { geometry, position } = strips(karts.length, LINKS);
    this.position = position;
    this.piece = new BufferAttribute(new Float32Array(position.count), 1).setUsage(DynamicDrawUsage);
    geometry.setAttribute("piece", this.piece);
    const paint = (name: string, color: (seat: number) => string) => {
      const list = new Float32Array(position.count * 3);
      const each = (LINKS + 1) * 2;
      karts.forEach(({ seat }, i) => {
        const c = new Color(color(seat));
        for (let k = 0; k < each; k++) c.toArray(list, (i * each + k) * 3);
      });
      geometry.setAttribute(name, new BufferAttribute(list, 3));
    };
    paint("plain", (seat) => seatLook(seat).color);
    paint("band", (seat) => seatLook(seat).ink);
    // Each whole piece ends in a band, so that pieces can be counted from the sofa.
    this.material = new ShaderMaterial({
      side: DoubleSide,
      vertexShader: `
        attribute float piece; attribute vec3 plain, band; varying float p; varying vec3 a, b;
        void main() {
          p = piece; a = plain; b = band; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying float p; varying vec3 a, b;
        void main() {
          float banded = step(0.1, p) * step(0.74, fract(p));
          vec3 c = mix(a, b, banded) * (gl_FrontFacing ? 1.0 : 0.72);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.length = karts.map(() => 0);
  }

  /** `neck` is where the scarf is tied, and `yaw` where the kart points. */
  set(i: number, kart: Kart, neck: Vector3, yaw: number, pitch: number, time: number, dt: number): void {
    const now = (this.length[i] as number) + (kart.scarf - (this.length[i] as number)) * Math.min(1, dt * 9);
    this.length[i] = now;
    const long = 0.8 + now * 2.3;
    const wild = kart.boost > 0 ? 1.5 : 0.8 + kart.speed / 90;
    for (let k = 0; k <= LINKS; k++) {
      const t = k / LINKS;
      const back = t * long;
      const wave = Math.sin(time * 15 - back * 1.5 + i * 2) * 0.2 * wild * Math.min(1, back / 2);
      const lift = Math.sin(time * 11 - back * 1.1 + i) * 0.22 * wild * Math.min(1, back / 2) + back * 0.05;
      const x = neck.x - Math.cos(yaw) * back - Math.sin(yaw) * wave;
      const z = neck.z - Math.sin(yaw) * back + Math.cos(yaw) * wave;
      const y = neck.y + lift - back * pitch;
      const half = 0.5;
      const at = (i * (LINKS + 1) + k) * 2;
      this.position.setXYZ(at, x + Math.sin(yaw) * half, y + 0.22, z - Math.cos(yaw) * half);
      this.position.setXYZ(at + 1, x - Math.sin(yaw) * half, y - 0.22, z + Math.cos(yaw) * half);
      this.piece.setX(at, (back - 0.8) / 2.3);
      this.piece.setX(at + 1, (back - 0.8) / 2.3);
    }
    this.position.needsUpdate = true;
    this.piece.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/** The air behind every kart, drawn as streaks on the road. It shows where to sit. */
export class Wakes {
  readonly mesh: Mesh;
  private readonly position: BufferAttribute;
  private readonly glow: BufferAttribute;
  private readonly strength: number[];
  private readonly material: ShaderMaterial;
  private readonly at = new Vector3();

  constructor(count: number, color: string) {
    const { geometry, position } = strips(count * LINES, PARTS);
    this.position = position;
    this.glow = new BufferAttribute(new Float32Array(position.count * 2), 2).setUsage(DynamicDrawUsage);
    geometry.setAttribute("glow", this.glow);
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { time: { value: 0 }, tint: { value: new Color(color) } },
      vertexShader: `
        attribute vec2 glow;
        varying vec2 g;
        void main() { g = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float time; uniform vec3 tint; varying vec2 g;
        void main() {
          float dash = 0.45 + 0.55 * step(0.35, fract(g.y * 0.16 - time * 3.2));
          gl_FragColor = vec4(tint, g.x * dash);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.strength = Array.from({ length: count }, () => 0);
  }

  update(road: Road, karts: readonly Kart[], time: number, dt: number, ahead: number): void {
    (this.material.uniforms.time as { value: number }).value = time;
    karts.forEach((kart, i) => {
      const tow = kart.boost > 0;
      const reach = tow ? RULES.towLength : RULES.slipstreamLength;
      const used = karts.some((o) => o.air > 0 && o.s < kart.s && kart.s - o.s < reach && Math.abs(o.d - kart.d) < 2.7);
      const off = kart.y > RULES.clearHeight || kart.lift > 0 || kart.place > 0 || kart.speed < 15;
      const wanted = off ? 0 : tow ? 0.95 : used ? 0.75 : 0.32;
      const now = (this.strength[i] as number) + (wanted - (this.strength[i] as number)) * Math.min(1, dt * 8);
      this.strength[i] = now;
      for (let line = 0; line < LINES; line++) {
        const lane = line - 1;
        for (let k = 0; k <= PARTS; k++) {
          const back = 2.4 + (k / PARTS) * (reach - 2.4) * (lane === 0 ? 0.8 : 1);
          const s = kart.s + kart.speed * ahead - back;
          const d = kart.d + lane * (1.25 + back * 0.045);
          const half = (tow ? 0.3 : 0.17) * (1 - (k / PARTS) * 0.5);
          const n = ((i * LINES + line) * (PARTS + 1) + k) * 2;
          for (let o = 0; o < 2; o++) {
            place(road, s, d + (o * 2 - 1) * half, 0.12, this.at);
            this.position.setXYZ(n + o, this.at.x, this.at.y, this.at.z);
            this.glow.setXY(n + o, now * Math.sin(Math.min(1, (k + 0.4) / PARTS) * Math.PI) ** 0.7, back + s);
          }
        }
      }
    });
    this.position.needsUpdate = true;
    this.glow.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
