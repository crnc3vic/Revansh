import {
  AmbientLight,
  Color,
  DirectionalLight,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Bulb } from "./bulb.ts";
import { BOARD, FLOOR, toY } from "./space.ts";

const LAMP = new Color("#ffd27a");
const LAMP_OFF = new Color("#4a2c17");

/** Curtain, floor, the brass frame of the board, and the lamps around it that count down the time. */
export class Theatre {
  readonly group = new Group();
  private readonly curtain: ShaderMaterial;
  private readonly floor: ShaderMaterial;
  private readonly lamps: InstancedMesh;
  private readonly tone = new Color();
  private readonly glows: Vector4[] = Array.from({ length: 8 }, () => new Vector4());
  /** Brightness of the stage light, 0 to 1. */
  light = 1;

  constructor() {
    const key = new DirectionalLight("#ffe2b0", 2.6);
    key.position.set(-5, 7, 9);
    const fill = new DirectionalLight("#7fb7b0", 0.9);
    fill.position.set(7, 1, 6);
    this.group.add(key, fill, new AmbientLight("#ffd9c0", 0.75));

    this.curtain = new ShaderMaterial({
      uniforms: { time: { value: 0 }, light: { value: 1 } },
      vertexShader:
        "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform float time; uniform float light; varying vec2 p;
        void main() {
          float hang = (7.6 - p.y) / 15.0;
          float x = p.x + sin(p.y * 0.35 + time * 0.35) * 0.09 * hang + sin(p.x * 0.7) * 0.25;
          float fold = 0.5 + 0.5 * sin(x * 5.2 + sin(x * 1.7) * 0.9);
          float crease = pow(fold, 1.6);
          vec3 c = mix(vec3(0.030, 0.004, 0.008), vec3(0.250, 0.022, 0.034), crease);
          float pool = exp(-dot(p * vec2(0.085, 0.16) + vec2(0.0, 0.25), p * vec2(0.085, 0.16) + vec2(0.0, 0.25)) * 1.6);
          float left = exp(-pow((p.x + 9.0 - (p.y + 6.0) * 0.35) * 0.42, 2.0));
          float right = exp(-pow((p.x - 9.0 + (p.y + 6.0) * 0.35) * 0.42, 2.0));
          c *= 0.35 + light * (0.95 * pool + 0.75 * (left + right));
          float swag = 5.75 + 0.55 * abs(sin(p.x * 0.42)) ;
          float over = smoothstep(swag - 0.03, swag + 0.03, p.y);
          float drape = 0.5 + 0.5 * sin((p.y - 0.55 * abs(sin(p.x * 0.42))) * 13.0);
          vec3 velvet = mix(vec3(0.05, 0.006, 0.010), vec3(0.20, 0.02, 0.03), drape);
          c = mix(c, velvet, over);
          float fringe = smoothstep(swag - 0.16, swag - 0.13, p.y) * (1.0 - over);
          c = mix(c, vec3(0.50, 0.29, 0.08) * (0.6 + 0.4 * sin(p.x * 60.0)), fringe);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const curtain = new Mesh(new PlaneGeometry(27, 15.2), this.curtain);
    curtain.position.z = -5;

    this.floor = new ShaderMaterial({
      uniforms: { glows: { value: this.glows }, tones: { value: [] }, light: { value: 1 } },
      vertexShader:
        "varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `
        uniform vec4 glows[8]; uniform vec3 tones[8]; uniform float light; varying vec3 w;
        void main() {
          float plank = fract(w.x * 0.8);
          float gap = smoothstep(0.0, 0.03, plank) * smoothstep(1.0, 0.97, plank);
          float grain = 0.85 + 0.15 * sin(floor(w.x * 0.8) * 17.0);
          vec3 c = vec3(0.085, 0.036, 0.018) * grain * mix(0.4, 1.0, gap) * (0.35 + 0.65 * light);
          for (int i = 0; i < 8; i++) {
            float dx = w.x - glows[i].x;
            float near = exp(-dx * dx * 1.5) * exp(-abs(w.z - 0.6) * 0.32);
            float wide = exp(-dx * dx * 0.22 - w.z * w.z * 0.05);
            c += tones[i] * glows[i].w * (near * 0.34 + wide * 0.09);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const floor = new Mesh(new PlaneGeometry(30, 15), this.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, FLOOR, 2.4);

    const width = (BOARD.right - BOARD.left) / 100;
    const height = (BOARD.bottom - BOARD.top) / 100;
    const frame = new Mesh(
      new RoundedBoxGeometry(width + 0.86, height + 0.86, 0.5, 4, 0.2),
      new MeshStandardMaterial({ color: "#8f5a26", roughness: 0.42, metalness: 0.55 }),
    );
    frame.position.set(0, (toY(BOARD.top) + toY(BOARD.bottom)) / 2, -0.3);

    const spots = ring(width + 0.43, height + 0.43, 0.42);
    this.lamps = new InstancedMesh(new IcosahedronGeometry(0.105, 2), new MeshBasicMaterial(), spots.length);
    spots.forEach(([x, y], i) => {
      this.lamps.setMatrixAt(i, new Matrix4().makeTranslation(x, y + frame.position.y, 0.02));
      this.lamps.setColorAt(i, LAMP);
    });
    this.group.add(curtain, floor, frame, this.lamps);
  }

  /** `left` is the share of time left, or null when no clock runs. Then the light runs around. */
  update(time: number, left: number | null, party: number, bulbs: readonly Bulb[], still: boolean): void {
    const count = this.lamps.count;
    for (let i = 0; i < count; i++) {
      const at = i / count;
      const run = still ? 0.6 : 0.5 + 0.5 * Math.sin(at * Math.PI * 24 - time * (2.4 + party * 5));
      const on = left === null ? 0.3 + run * (0.45 + party * 0.5) : at < left ? 0.92 : 0;
      this.lamps.setColorAt(i, this.tone.copy(LAMP_OFF).lerp(LAMP, on));
    }
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
    bulbs.forEach((bulb, i) => {
      this.glows[i]?.set(bulb.x, 0, 0, bulb.glow);
    });
    const uniforms = this.floor.uniforms as Record<string, { value: unknown }>;
    (uniforms.tones as { value: Color[] }).value = Array.from({ length: 8 }, (_, i) => bulbs[i]?.color ?? LAMP_OFF);
    (uniforms.light as { value: number }).value = this.light;
    (this.curtain.uniforms.time as { value: number }).value = still ? 0 : time;
    (this.curtain.uniforms.light as { value: number }).value = this.light;
  }
}

/** Evenly spaced spots on the edge of a box, clockwise from the middle of the top. */
function ring(width: number, height: number, gap: number): [number, number][] {
  const around = 2 * (width + height);
  const count = Math.round(around / gap);
  return Array.from({ length: count }, (_, i) => {
    let d = (i / count) * around + width / 2;
    if (d >= around) d -= around;
    if (d < width) return [d - width / 2, height / 2];
    d -= width;
    if (d < height) return [width / 2, height / 2 - d];
    d -= height;
    if (d < width) return [width / 2 - d, -height / 2];
    return [-width / 2, d - width - height / 2];
  });
}
