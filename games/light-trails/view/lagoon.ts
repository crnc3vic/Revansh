import { createRng, mix, rand, randRange } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Shape,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Lagoon, type Rock, RULES } from "../sim/rules.ts";
import { tint } from "./boats.ts";

const { halfWidth: W, halfDepth: D } = RULES;

/** A point on the shore. The share moves it inwards. */
export function onShore(a: number, share: number, out: { x: number; z: number }): void {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const far = share / Math.cbrt(Math.abs(c / W) ** 3 + Math.abs(s / D) ** 3);
  out.x = c * far;
  out.z = s * far;
}

const WATER_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = vec2(position.x, -position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const WATER_FRAGMENT = /* glsl */ `
uniform float time;
uniform float open;
varying vec2 vAt;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float reach(vec2 p, float share) {
  vec2 q = abs(p) / (vec2(${W}.0, ${D}.0) * share);
  return pow(q.x * q.x * q.x + q.y * q.y * q.y, 1.0 / 3.0);
}
void main() {
  float far = clamp((vAt.y + ${D}.0) / ${D * 2}.0, 0.0, 1.0);
  float swell = noise(vAt * vec2(0.16, 0.42) + vec2(time * 0.12, time * 0.3));
  float fine = noise(vAt * vec2(0.55, 1.7) + vec2(-time * 0.35, time * 0.5) + swell * 2.0);
  vec3 deep = vec3(0.012, 0.055, 0.085);
  vec3 shallow = vec3(0.03, 0.2, 0.22);
  vec3 dusk = vec3(0.62, 0.23, 0.12);
  float shore = reach(vAt, 1.0);
  vec3 color = mix(deep, shallow, smoothstep(0.72, 1.02, shore) * 0.7 + swell * 0.12);
  // The last of the sunset lies on the far water in broken strips.
  float strips = smoothstep(0.45, 0.8, fine * 0.6 + swell * 0.5);
  float glow = exp(-far * 3.6) * (0.35 + 0.65 * exp(-pow(vAt.x / 26.0, 2.0)));
  color = mix(color, dusk, glow * (0.25 + 0.75 * strips) * 0.75);
  color += vec3(0.05, 0.12, 0.13) * smoothstep(0.7, 0.92, fine) * 0.5;
  color += vec3(0.35, 0.42, 0.36) * smoothstep(0.965, 1.0, shore + (swell - 0.5) * 0.04) * 0.35;

  float edge = reach(vAt, open);
  float drift = noise(vAt * 0.11 + vec2(time * 0.22, -time * 0.1)) * 0.65 + noise(vAt * 0.3 - time * 0.15) * 0.35;
  float inside = 1.0 - open < 0.001 ? 0.0 : smoothstep(1.0, 1.05, edge);
  vec3 mist = mix(vec3(0.13, 0.22, 0.28), vec3(0.29, 0.37, 0.4), drift);
  color = mix(color, mist, inside * (0.72 + 0.25 * drift));
  float rim = open > 0.999 ? 0.0 : smoothstep(0.035, 0.0, abs(edge - 1.015));
  color = mix(color, vec3(0.85, 0.95, 0.9), rim * (0.65 + 0.35 * sin(time * 3.0 + (vAt.x - vAt.y) * 0.6)));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

export class Land {
  readonly group = new Group();
  private readonly time = { value: 0 };
  private readonly open = { value: 1 };
  private readonly rocks = new Group();
  private readonly stone = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });

  constructor(detail: number) {
    const water = new Mesh(
      new PlaneGeometry(W * 2 + 6, D * 2 + 6),
      new ShaderMaterial({
        vertexShader: WATER_VERTEX,
        fragmentShader: WATER_FRAGMENT,
        uniforms: { time: this.time, open: this.open },
      }),
    );
    water.rotation.x = -Math.PI / 2;
    this.group.add(water, bank(), this.rocks);
    this.scatter(detail);
    this.village();
  }

  update(dt: number, open: number): void {
    this.time.value += dt;
    this.open.value = open;
  }

  setRocks({ rocks, id }: Lagoon): void {
    this.clearRocks();
    if (rocks.length === 0) return;
    const parts: BufferGeometry[] = [];
    rocks.forEach(({ x, z, r }, k) => {
      const grey = new Color("#5d6670");
      const moss = new Color("#4d6a4c");
      parts.push(tint(boulder(r * 1.02, k).scale(1, 0.5, 1), grey, x, 0, z));
      parts.push(tint(boulder(r * 0.74, k + 9).scale(1, 0.5, 1), moss, x, r * 0.2, z));
      if (id === "oldLighthouse" && k === 0) return;
      for (let i = 0; i < Math.round(r); i++) {
        const a = mix(k, i) * Math.PI * 2;
        const far = r * 0.45 * mix(i, k, 3);
        const high = 2.4 + mix(i, k, 7) * 1.6;
        for (const [s, y] of [
          [1, 0.5],
          [0.7, 1],
        ] as const)
          parts.push(
            tint(
              new ConeGeometry(0.95 * s, high * 0.62, 6),
              new Color(y === 1 ? "#3d7460" : "#2d5a4d"),
              x + Math.cos(a) * far,
              r * 0.42 + high * 0.5 * y,
              z + Math.sin(a) * far,
            ),
          );
      }
    });
    if (id === "oldLighthouse") {
      const { x, z } = rocks[0] as Rock;
      const cream = new Color("#e8dcc4");
      const rust = new Color("#a8452f");
      for (let i = 0; i < 4; i++)
        parts.push(
          tint(
            new CylinderGeometry(1.5 - i * 0.2, 1.7 - i * 0.2, 1.7, 12),
            i % 2 === 0 ? cream : rust,
            x,
            2.4 + i * 1.7,
            z,
          ),
        );
      parts.push(tint(new ConeGeometry(1.25, 1.1, 12), rust, x, 10.8, z));
      const lamp = new Mesh(new CylinderGeometry(0.7, 0.7, 1.1, 10), new MeshBasicMaterial({ color: "#ffe7a6" }));
      lamp.position.set(x, 9.7, z);
      this.rocks.add(lamp);
    }
    const mesh = new Mesh(mergeGeometries(parts) as BufferGeometry, this.stone);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.rocks.add(mesh);
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
    this.stone.dispose();
  }

  private clearRocks(): void {
    for (const child of [...this.rocks.children]) {
      this.rocks.remove(child);
      if (!(child instanceof Mesh)) continue;
      child.geometry.dispose();
      if (child.material !== this.stone) child.material.dispose();
    }
  }

  /** Pines on the far bank and at the sides, reeds at the water, and stones along the shore. */
  private scatter(detail: number): void {
    const rng = createRng(23);
    const pine = mergeGeometries(
      [
        [1.5, 2.4, 1.9],
        [1.15, 2.1, 3.2],
        [0.75, 1.8, 4.4],
      ].map(([r, h, y]) => new ConeGeometry(r, h, 7).translate(0, y as number, 0)),
    ) as BufferGeometry;
    const pines: Spot[] = [];
    const stones: Spot[] = [];
    const reeds: Spot[] = [];
    const p = { x: 0, z: 0 };
    for (let i = 0; i < 190 * detail; i++) {
      const x = randRange(rng, -66, 66);
      const z = randRange(rng, -44, 21);
      const out = Math.cbrt(Math.abs(x / W) ** 3 + Math.abs(z / D) ** 3);
      const home = Math.abs(x + 33) < 9 && z > -34;
      if (out < 1.16 || home || (z > -24 && Math.abs(x) < 50)) continue;
      pines.push({
        x,
        y: 1.1,
        z,
        size: randRange(rng, 0.7, 1.25),
        color: ["#1f4a47", "#285a50", "#1b3f45"][i % 3] as string,
      });
    }
    for (let i = 0; i < 90; i++) {
      onShore(rand(rng) * Math.PI * 2, randRange(rng, 1.015, 1.05), p);
      stones.push({ ...p, y: 0.2, size: randRange(rng, 0.35, 1.1), color: i % 2 === 0 ? "#55606b" : "#6d6f70" });
    }
    for (let i = 0; i < 150 * detail; i++) {
      // Clumps, not an even fringe.
      onShore(Math.floor(rand(rng) * 14) * 0.449 + rand(rng) * 0.16, randRange(rng, 0.99, 1.04), p);
      reeds.push({ ...p, y: 0, size: randRange(rng, 0.7, 1.3), color: i % 3 === 0 ? "#8c8a4e" : "#5c7a4d" });
    }
    const bushes: Spot[] = [];
    for (let i = 0; i < 240 * detail; i++) {
      const x = randRange(rng, -64, 64);
      const z = randRange(rng, -40, 40);
      const out = Math.cbrt(Math.abs(x / W) ** 3 + Math.abs(z / D) ** 3);
      // Low growth in patches. In front of the water it must not cover a boat.
      if (out < 1.1 || mix(Math.floor(x / 9), Math.floor(z / 7)) < 0.45) continue;
      const size = randRange(rng, 0.4, 1.3) * (z > 0 ? 0.8 : 1);
      bushes.push({ x, y: 1.2, z, size, color: ["#34605a", "#41705a", "#5a7f58", "#2c5257"][i % 4] as string });
    }
    this.group.add(
      crowd(new IcosahedronGeometry(1, 1).scale(1.2, 0.8, 1.2), bushes, false),
      crowd(pine, pines, true),
      crowd(new IcosahedronGeometry(1, 0), stones, false),
      crowd(new ConeGeometry(0.11, 2.2, 4).translate(0, 1.1, 0), reeds, false),
    );
  }

  /** A few houses with lit windows and a jetty. People were here before us. */
  private village(): void {
    const wall = new Color("#7c4a3a");
    const roof = new Color("#2c2f42");
    const plank = new Color("#7a5a40");
    const parts: BufferGeometry[] = [];
    const lights: BufferGeometry[] = [];
    for (const [x, z, turn, size] of [
      [-39, -29, 0.25, 1],
      [-32.5, -31, -0.1, 1.25],
      [-26, -29.5, -0.3, 0.9],
    ] as const) {
      const place = new Matrix4()
        .makeRotationY(turn)
        .scale(new Vector3(size, size, size))
        .setPosition(x, 1.1, z);
      const put = (g: BufferGeometry) => g.applyMatrix4(place);
      parts.push(put(tint(new BoxGeometry(4.4, 2.4, 3), wall, 0, 1.2, 0)));
      const gable = new Shape();
      gable.moveTo(-1.95, 0);
      gable.lineTo(0, 1.9);
      gable.lineTo(1.95, 0);
      parts.push(
        put(
          tint(new ExtrudeGeometry(gable, { depth: 5, bevelEnabled: false }).rotateY(Math.PI / 2), roof, -2.5, 2.35, 0),
        ),
      );
      parts.push(put(tint(new BoxGeometry(0.5, 1.4, 0.5), wall, 1.2, 4, -0.5)));
      for (const wx of [-1.2, 0.2, 1.4]) lights.push(put(new BoxGeometry(0.75, 0.9, 0.1).translate(wx, 1.35, 1.52)));
    }
    parts.push(tint(new BoxGeometry(2, 0.22, 7), plank, -32.5, 0.95, -24));
    for (const x of [-33.3, -31.7])
      for (const z of [-21, -23.5]) parts.push(tint(new CylinderGeometry(0.14, 0.14, 2, 6), plank, x, 0.6, z));
    const houses = new Mesh(
      mergeGeometries(parts) as BufferGeometry,
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    );
    houses.castShadow = true;
    houses.receiveShadow = true;
    this.group.add(
      houses,
      new Mesh(mergeGeometries(lights) as BufferGeometry, new MeshBasicMaterial({ color: "#ffc46b" })),
    );
  }
}

interface Spot {
  x: number;
  y: number;
  z: number;
  size: number;
  color: string;
}

function crowd(geometry: BufferGeometry, spots: Spot[], shadow: boolean): InstancedMesh {
  const mesh = new InstancedMesh(
    geometry,
    new MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    spots.length,
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const color = new Color();
  spots.forEach(({ x, y, z, size, color: c }, i) => {
    turn.setFromAxisAngle(up, i * 2.4);
    mesh.setMatrixAt(i, matrix.compose(new Vector3(x, y, z), turn, new Vector3(size, size, size)));
    mesh.setColorAt(i, color.set(c));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

function boulder(r: number, seed: number): BufferGeometry {
  const rock = new IcosahedronGeometry(r, 2);
  const at = rock.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const k = 1 - 0.13 * mix(seed, Math.round(x * 50), Math.round(y * 50), Math.round(z * 50));
    at.setXYZ(i, x * k, y * k, z * k);
  }
  rock.computeVertexNormals();
  return rock;
}

/** The ground around the lagoon, with a hole for the water. */
function bank(): Mesh {
  const shape = new Shape();
  shape.moveTo(-90, -48);
  shape.lineTo(90, -48);
  shape.lineTo(90, 70);
  shape.lineTo(-90, 70);
  const hole = new Path();
  const p = { x: 0, z: 0 };
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    onShore(a, 1.03 + Math.sin(a * 9) * 0.006 + Math.sin(a * 5 + 1) * 0.008, p);
    if (i === 0) hole.moveTo(p.x, -p.z);
    else hole.lineTo(p.x, -p.z);
  }
  shape.holes.push(hole);
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.3,
    bevelSize: 1,
    bevelThickness: 0.8,
    bevelSegments: 3,
    bevelOffset: -1,
  });
  const mesh = new Mesh(geometry.rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#3d6157", roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
}
