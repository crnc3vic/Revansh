import { clamp, seatLook } from "@gamerr/kit";
import {
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
} from "three";
import { type Boat, isSolid, type Light, type State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import type { Sprites } from "./sprites.ts";
import { WHITE } from "./sprites.ts";

const HEIGHT = 1.9;
/** One shape on every so many pieces of light, so that nobody needs to tell colours apart. */
const SHAPE_EVERY = 11;

const COMMON = /* glsl */ `
attribute vec4 line;
attribute vec2 turn;
attribute vec4 tint;
attribute vec2 power;
varying vec2 vUv;
varying vec4 vTint;
varying float vPower;
varying vec2 vPlace;
`;

const WALL_VERTEX = /* glsl */ `
${COMMON}
void main() {
  vec2 at = mix(line.xy, line.zw, position.x);
  vPower = mix(power.x, power.y, position.x);
  vUv = position.xy;
  vTint = tint;
  vPlace = at;
  float high = ${HEIGHT} * smoothstep(0.0, 0.7, vPower) + 0.12;
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x, position.y * high, at.y, 1.0);
}`;

const WALL_FRAGMENT = /* glsl */ `
uniform float time;
varying vec2 vUv;
varying vec4 vTint;
varying float vPower;
varying vec2 vPlace;
void main() {
  float shimmer = 0.5 + 0.5 * sin(vPlace.x * 1.7 + vPlace.y * 2.1 - time * 3.0 + vUv.y * 2.0);
  float crest = smoothstep(0.8, 0.97, vUv.y);
  float foot = smoothstep(0.35, 0.0, vUv.y);
  vec3 color = mix(vTint.rgb, vec3(1.0, 0.97, 0.9), clamp(crest * 0.5 + foot * 0.3 + vTint.a, 0.0, 1.0));
  color *= 0.85 + 0.35 * shimmer * (1.0 - crest) + crest * 0.3;
  float body = mix(0.72, 0.9, max(crest, foot));
  float a = body * smoothstep(0.0, 0.25, vPower) + 0.0;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.85);
}`;

const GLOW_VERTEX = /* glsl */ `
${COMMON}
void main() {
  vec2 at = mix(line.xy, line.zw, position.x);
  float a = mix(turn.x, turn.y, position.x);
  float side = position.y * 2.0 - 1.0;
  at += vec2(-sin(a), cos(a)) * side * 3.4;
  vUv = vec2(position.x, side);
  vPower = mix(power.x, power.y, position.x);
  vTint = tint;
  vPlace = at;
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x, 0.06, at.y, 1.0);
}`;

const GLOW_FRAGMENT = /* glsl */ `
uniform float time;
varying vec2 vUv;
varying vec4 vTint;
varying float vPower;
varying vec2 vPlace;
void main() {
  float d = abs(vUv.y);
  float ripple = 0.75 + 0.25 * sin(vPlace.y * 5.0 + sin(vPlace.x * 1.3 + time) * 1.6 + time * 1.5);
  float a = (exp(-d * d * 7.0) * 0.55 + smoothstep(0.12, 0.0, d) * 0.4) * (1.0 - d) * ripple;
  gl_FragColor = vec4(vTint.rgb, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a * (0.25 + 0.75 * vPower), 0.0);
}`;

/** Every trail on the lagoon: a standing curtain of light and its glow on the water, in two draw calls. */
export class Trails {
  readonly group = new Group();
  private readonly geometry = new InstancedBufferGeometry();
  private readonly line: InstancedBufferAttribute;
  private readonly turn: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;
  private readonly power: InstancedBufferAttribute;
  private readonly materials: ShaderMaterial[];
  private readonly colors = Array.from({ length: 8 }, (_, seat) => {
    const color = new Color(seatLook(seat).color);
    // White would outshine everyone else.
    return color.multiplyScalar(color.r + color.g + color.b > 2.3 ? 0.62 : 1);
  });
  private readonly time = { value: 0 };
  private readonly most: number;
  private count = 0;

  constructor(boats: number) {
    const each = Math.ceil(((RULES.lightSeconds + RULES.fadeSeconds) * 60) / RULES.layEvery);
    this.most = boats * (each + 4);
    this.geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const attribute = (name: string, size: number) => {
      const made = new InstancedBufferAttribute(new Float32Array(this.most * size), size);
      made.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, made);
      return made;
    };
    this.line = attribute("line", 4);
    this.turn = attribute("turn", 2);
    this.tint = attribute("tint", 4);
    this.power = attribute("power", 2);
    this.materials = [
      [GLOW_VERTEX, GLOW_FRAGMENT],
      [WALL_VERTEX, WALL_FRAGMENT],
    ].map(
      ([vertexShader, fragmentShader]) =>
        new ShaderMaterial({
          vertexShader: vertexShader as string,
          fragmentShader: fragmentShader as string,
          uniforms: { time: this.time },
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: CustomBlending,
          blendSrc: OneFactor,
          blendDst: OneMinusSrcAlphaFactor,
        }),
    );
    this.materials.forEach((material, i) => {
      const mesh = new Mesh(this.geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2 + i;
      this.group.add(mesh);
    });
  }

  update(
    state: Readonly<State>,
    at: (boat: Readonly<Boat>) => { x: number; z: number },
    shapes: Sprites,
    dt: number,
  ): void {
    this.time.value += dt;
    this.count = 0;
    for (const boat of state.boats) {
      let before: Light | null = null;
      for (const light of boat.trail) {
        if (before && light.n === before.n + 1) {
          this.piece(state, before, light.x, light.z, light.angle, light, this.strength(state, light));
        }
        before = light;
        if (light.n % SHAPE_EVERY === 5 && isSolid(state, light))
          shapes.add(
            light.x,
            HEIGHT + 0.5,
            light.z,
            1.7,
            light.owner,
            WHITE,
            Math.min(1, this.strength(state, light) * 2),
          );
      }
      if (before && boat.afloat && before.n === boat.laid - 1) {
        const { x, z } = at(boat);
        this.piece(state, before, x - Math.cos(boat.angle), z - Math.sin(boat.angle), boat.angle, before, 1);
      }
    }
    this.geometry.instanceCount = this.count;
    for (const [attribute, size] of [
      [this.line, 4],
      [this.turn, 2],
      [this.tint, 4],
      [this.power, 2],
    ] as const) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * size);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    for (const material of this.materials) material.dispose();
  }

  /** 1 for new light. Below 0.35 it can no longer hurt, and the curtain has sunk to the water. */
  private strength(state: Readonly<State>, light: Readonly<Light>): number {
    const left = light.born + RULES.lightSeconds - state.clock;
    if (left <= 0) return Math.max(0, 0.12 * (1 + left / RULES.fadeSeconds));
    return Math.min(1, 0.42 + left / 3);
  }

  private piece(
    state: Readonly<State>,
    from: Readonly<Light>,
    x: number,
    z: number,
    angle: number,
    owner: Readonly<Light>,
    power: number,
  ): void {
    if (this.count >= this.most) return;
    const i = this.count++;
    const color = this.colors[owner.owner] as Color;
    // Newly claimed light flashes white until it can hurt.
    const flash = clamp((owner.solidFrom + 0.15 - state.clock) / 0.45, 0, 1) * (owner.solidFrom > owner.born ? 1 : 0);
    this.line.setXYZW(i, from.x, from.z, x, z);
    this.turn.setXY(i, from.angle, angle);
    this.tint.setXYZW(i, color.r, color.g, color.b, flash * 0.9);
    this.power.setXY(i, this.strength(state, from), power);
  }
}
