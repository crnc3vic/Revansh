import { createRng, type Rng, rand } from "@gamerr/kit";
import {
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  type IUniform,
  type Material,
  Mesh,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Texture,
  TorusGeometry,
} from "three";
import { type BlockMap, FIELD, type Rect } from "../sim/maps.ts";
import { log } from "./goods.ts";
import { doorShape, oldHouse } from "./house.ts";
import { GROUND, PAINT, paving } from "./paint.ts";
import { box, merge, shades, tint } from "./shapes.ts";

export const WATER = -1.1;
export const PIER_END = -10.6;

/** One neighbourhood: ground, quay, stands, trees, and the houses where people live already. */
export class Block {
  readonly group = new Group();
  readonly blade: Mesh;
  private readonly floor: Texture;

  constructor(map: BlockMap, active: number, material: Material) {
    this.floor = paving(map);
    const ground = new Mesh(new PlaneGeometry(1, 1), new MeshLambertMaterial({ map: this.floor }));
    this.group.add(...slabs(map, ground), ground);
    ground.visible = false;
    const rng = createRng(map.id.length * 13 + 5);
    const list: BufferGeometry[] = [...quay(map, rng), ...stands(map), ...nature(map, rng)];
    for (const w of map.walls) list.push(...ruin(w, rng));
    map.plots.forEach((p, i) => {
      if (i >= active) list.push(oldHouse(40 + i * 7 + map.id.length, i % 3).translate(p.x, 0, p.z));
    });
    const solid = new Mesh(merge(list), material);
    solid.castShadow = solid.receiveShadow = true;
    this.blade = new Mesh(
      merge([
        tint(new CylinderGeometry(0.62, 0.62, 0.05, 22).rotateX(Math.PI / 2), "#c9d2d4"),
        ...Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return box(0.14, 0.14, 0.05, "#8c989c")
            .rotateZ(a)
            .translate(Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0);
        }),
        box(0.16, 0.16, 0.08, "#4a5459"),
      ]),
      material,
    );
    this.blade.position.set(map.saw.x, 1.05, map.saw.z);
    this.group.add(solid, this.blade);
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      if (o.material instanceof MeshLambertMaterial && o.material.map) o.material.dispose();
    });
    this.floor.dispose();
  }
}

/** The ground is cut where there is water. */
function slabs(map: BlockMap, like: Mesh): Mesh[] {
  const left = GROUND.x - GROUND.w;
  const right = GROUND.x + GROUND.w;
  const front = GROUND.z + GROUND.d;
  const part = (x0: number, z0: number, x1: number, z1: number) => {
    const g = new PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.getAttribute("position");
    const uv = g.getAttribute("uv");
    for (let i = 0; i < p.count; i++)
      uv.setXY(i, (p.getX(i) - left) / (GROUND.w * 2), 1 - (p.getZ(i) - GROUND.z + GROUND.d) / (GROUND.d * 2));
    const m = new Mesh(g, like.material);
    m.receiveShadow = true;
    return m;
  };
  const w = map.water[0];
  if (!w) return [part(left, FIELD.back, right, front)];
  // Every canal so far runs straight to the viewer.
  return [
    part(left, FIELD.back, w.x - w.w, front),
    part(w.x + w.w, FIELD.back, right, front),
    ...map.bridges.map((b) => part(b.x - b.w, b.z - b.d, b.x + b.w, b.z + b.d)),
  ];
}

function quay(map: BlockMap, rng: Rng): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  const stone = shades(21, "#d8c8a8", 0.14);
  const canal = map.water[0];
  for (let x = -32; x < 32; ) {
    const w = 1.5 + rand(rng) * 1.1;
    const mid = x + w / 2;
    x += w;
    if (canal && Math.abs(mid - canal.x) < canal.w + w / 2) continue;
    list.push(box(w - 0.05, 0.24, 0.8, stone(), mid, 0.06, FIELD.back + 0.15));
    list.push(box(w - 0.03, 1.5, 0.3, stone().multiplyScalar(0.72), mid, -0.75, FIELD.back - 0.1));
  }
  if (canal) {
    for (const s of [-1, 1])
      for (let z = FIELD.back; z < 16; z += 1.4) {
        const x = canal.x + s * (canal.w + 0.12);
        const onBridge = map.bridges.some((b) => Math.abs(z + 0.7 - b.z) < b.d + 0.5);
        if (!onBridge) list.push(box(0.5, 0.24, 1.35, stone(), x, 0.06, z + 0.7));
        list.push(box(0.16, 1.5, 1.38, stone().multiplyScalar(0.7), canal.x + s * (canal.w - 0.02), -0.76, z + 0.7));
      }
    for (const b of map.bridges) {
      const plank = shades(33, PAINT.wood, 0.25);
      for (let x = b.x - b.w - 0.2; x < b.x + b.w + 0.2; x += 0.42)
        list.push(box(0.38, 0.12, b.d * 2, plank(), x + 0.2, 0.05, b.z));
      for (const s of [-1, 1]) list.push(box(b.w * 2 + 0.5, 0.22, 0.24, PAINT.darkWood, b.x, 0.16, b.z + s * b.d));
    }
  }
  // The pier.
  const plank = shades(27, "#a9814f", 0.25);
  for (let z = FIELD.back - 0.4; z > PIER_END; z -= 0.46)
    list.push(box(3, 0.14, 0.4, plank(), map.pier + (rand(rng) - 0.5) * 0.1, 0.02, z));
  for (const s of [-1, 1])
    for (const z of [-8.6, PIER_END + 0.1]) {
      list.push(tint(new CylinderGeometry(0.16, 0.16, 2.4, 8), PAINT.darkWood, map.pier + s * 1.45, -0.6, z));
      list.push(tint(new CylinderGeometry(0.2, 0.2, 0.14, 8), PAINT.cream, map.pier + s * 1.45, 0.64, z));
    }
  for (const x of [-18.6, -3.4, 3.4, 11, 18.6]) {
    if (Math.abs(x - map.pier) < 2.4 || (canal && Math.abs(x) < 3)) continue;
    list.push(tint(new CylinderGeometry(0.22, 0.28, 0.6, 9), PAINT.iron, x, 0.45, FIELD.back + 0.1));
    list.push(tint(new SphereGeometry(0.3, 9, 6).scale(1, 0.55, 1), PAINT.iron, x, 0.78, FIELD.back + 0.1));
  }
  // Small boats.
  for (const [x, color, turn] of [
    [-19.5, "#2f7f86", 0.1],
    [14.2, "#b7472f", -0.12],
    [19.8, "#e2d6b8", 0.06],
  ] as const) {
    const hull = [
      tint(
        new SphereGeometry(1, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.7, 0.8, 0.75),
        color,
        0,
        0,
        0,
      ),
      tint(new TorusGeometry(1, 0.07, 5, 20).rotateX(Math.PI / 2).scale(1.7, 1, 0.75), PAINT.cream, 0, 0, 0),
      tint(new CylinderGeometry(1, 1, 0.04, 20).scale(1.62, 1, 0.7), PAINT.darkWood, 0, -0.14, 0),
      box(0.35, 0.08, 1.3, PAINT.wood, -0.4, -0.05, 0),
      box(0.35, 0.08, 1.2, PAINT.wood, 0.7, -0.05, 0),
    ];
    const boat = merge(hull).rotateY(turn);
    list.push(boat.translate(x, WATER + 0.62, FIELD.back - 1.6));
  }
  return list;
}

function stands(map: BlockMap): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  for (const s of map.stands) {
    const rng = createRng(Math.round(s.x * 10 + s.z));
    const at = (g: BufferGeometry) => list.push(g.translate(s.x, 0, s.z));
    if (s.gives === "stone") {
      const c = shades(6, "#dccaa8", 0.16);
      at(box(3, 0.14, 2, PAINT.darkWood, 0, 0.07, 0));
      for (let level = 0; level < 3; level++)
        for (let i = 0; i < 4 - level; i++)
          for (let j = 0; j < 2; j++)
            at(
              box(0.66, 0.42, 0.84, c())
                .rotateY((rand(rng) - 0.5) * 0.16)
                .translate(-1.02 + i * 0.69 + level * 0.34, 0.35 + level * 0.43, -0.45 + j * 0.9),
            );
    } else if (s.gives === "log") {
      for (const [y, z] of [
        [0, -0.68],
        [0, 0],
        [0, 0.68],
        [0.58, -0.34],
        [0.58, 0.34],
        [1.16, 0],
      ] as const)
        at(log(2.9, 0.34, 0).translate((rand(rng) - 0.5) * 0.2, y, z));
      for (const x of [-1.2, 1.2]) at(box(0.14, 1.1, 0.14, PAINT.darkWood, x, 0.5, 1.08));
    } else if (s.gives === "tiles") {
      const c = shades(14, "#cc6238", 0.32);
      at(box(3, 0.16, 2, PAINT.darkWood, 0, 0.08, 0));
      for (let level = 0; level < 5; level++)
        for (let i = 0; i < 8; i++)
          for (const z of [-0.46, 0.46])
            at(
              tint(
                new CylinderGeometry(0.19, 0.19, 0.86, 6, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
                c(),
                -1.22 + i * 0.35,
                0.18 + level * 0.22,
                z,
              ),
            );
    } else if (s.gives === "bucket") {
      const c = shades(18, "#cdbd9c", 0.2);
      for (let level = 0; level < 3; level++)
        for (let i = 0; i < 12; i++) {
          const a = ((i + level * 0.5) / 12) * Math.PI * 2;
          at(
            box(0.34, 0.3, 0.52, c())
              .rotateY(-a)
              .translate(Math.cos(a) * 0.95, 0.16 + level * 0.31, Math.sin(a) * 0.95),
          );
        }
      at(tint(new CylinderGeometry(0.82, 0.82, 0.05, 18), "#3aa3c8", 0, 0.62, 0));
      for (const x of [-0.95, 0.95]) at(box(0.14, 1.9, 0.14, PAINT.darkWood, x, 1.2, 0));
      at(tint(new CylinderGeometry(0.09, 0.09, 2, 8).rotateZ(Math.PI / 2), PAINT.wood, 0, 1.75, 0));
      at(tint(new CylinderGeometry(0.02, 0.02, 0.9, 4), PAINT.cream, 0, 1.3, 0));
      at(tint(new CylinderGeometry(0.24, 0.18, 0.34, 9), "#8d9aa0", 0, 0.92, 0));
      at(tint(new ConeGeometry(1.5, 0.7, 4).rotateY(Math.PI / 4), PAINT.clay, 0, 2.45, 0));
    } else {
      // A door leans on its frame. The sign is large enough to read from the sofa.
      at(box(1.6, 0.14, 1.2, PAINT.darkWood, 0, 0.07, 0));
      at(doorShape(s.sign).scale(1.32, 1.25, 1.3).rotateX(-0.3).translate(0, 0.16, 0.3));
      at(box(0.12, 1.7, 0.12, PAINT.darkWood, -0.5, 0.8, -0.5));
      at(box(0.12, 1.7, 0.12, PAINT.darkWood, 0.5, 0.8, -0.5));
    }
  }
  const { x, z } = map.saw;
  list.push(box(3.8, 0.16, 1.5, "#a87440", x, 0.95, z));
  for (const dx of [-1.7, 1.7])
    for (const dz of [-0.55, 0.55]) list.push(box(0.2, 0.9, 0.2, PAINT.darkWood, x + dx, 0.45, z + dz));
  list.push(box(3.2, 0.12, 0.12, PAINT.darkWood, x, 0.4, z + 0.55));
  const dust = shades(51, "#e3c58d", 0.2);
  for (let i = 0; i < 14; i++)
    list.push(
      tint(
        new SphereGeometry(0.2, 5, 4).scale(1, 0.35, 1),
        dust(),
        x - 0.9 + (i % 7) * 0.3,
        0.04,
        z + 0.2 + (i % 3) * 0.3,
      ),
    );
  return list;
}

/** What is left of the town wall. */
function ruin(w: Rect, rng: Rng): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  const c = shades(Math.round(w.x * 3 + w.z), "#a89678", 0.24);
  const alongX = w.w > w.d;
  const long = Math.max(w.w, w.d);
  const at = (t: number, y: number, size: number, h: number) =>
    list.push(
      alongX
        ? box(size - 0.04, h - 0.04, w.d * 2, c(), w.x + t, y + h / 2, w.z)
        : box(w.w * 2, h - 0.04, size - 0.04, c(), w.x, y + h / 2, w.z + t),
    );
  for (let level = 0; level < 4; level++)
    for (let t = -long - (level % 2) * 0.3; t < long - 0.1; ) {
      const size = 0.7 + rand(rng) * 0.5;
      const from = Math.max(-long, t);
      const to = Math.min(long, t + size);
      t += size;
      if (to - from < 0.12 || (level === 3 && rand(rng) < 0.5)) continue;
      at((from + to) / 2, level * 0.42, to - from, 0.42);
    }
  return list;
}

function nature(map: BlockMap, rng: Rng): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  const leaf = shades(61, PAINT.pine, 0.4);
  const olive = shades(62, PAINT.olive, 0.35);
  const cypress = (x: number, z: number, h: number) => {
    list.push(tint(new CylinderGeometry(0.14, 0.2, 0.8, 6), PAINT.bark, x, 0.4, z));
    for (let i = 0; i < 5; i++)
      list.push(tint(new SphereGeometry(0.75 - i * 0.12, 8, 7).scale(1, 1.6, 1), leaf(), x, 1.1 + (i * h) / 5.4, z));
  };
  const tree = (x: number, z: number, size: number) => {
    list.push(tint(new CylinderGeometry(0.16, 0.3, 1.9, 7).rotateZ(0.12), PAINT.bark, x, 0.9, z));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = i === 0 ? 0 : 0.9 * size;
      list.push(
        tint(
          new SphereGeometry(0.72 * size + rand(rng) * 0.25, 8, 6).scale(1, 0.78, 1),
          olive(),
          x + Math.cos(a) * r,
          2.2 + (i % 3) * 0.42,
          z + Math.sin(a) * r * 0.9,
        ),
      );
    }
  };
  const lavender = (x: number, z: number) => {
    const c = shades(70 + Math.round(x), PAINT.lavender, 0.35);
    list.push(tint(new SphereGeometry(0.42, 7, 5).scale(1, 0.6, 1), PAINT.leaf, x, 0.15, z));
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      list.push(tint(new ConeGeometry(0.09, 0.6, 5), c(), x + Math.cos(a) * 0.28, 0.62, z + Math.sin(a) * 0.28));
    }
  };
  for (const s of [-1, 1]) {
    cypress(s * 22.6, -5.6, 4.6);
    cypress(s * 24.4, -3.4, 5.4);
    tree(s * 23.6, 2.4, 1.1);
    cypress(s * 22.8, 6.4, 3.6);
    tree(s * 24.6, 9.6, 1.2);
    for (let i = 0; i < 5; i++) lavender(s * (22 + rand(rng) * 1.2), -1.8 + i * 1.1);
  }
  // A dry stone wall and lavender in front.
  const dry = shades(64, "#b3a284", 0.3);
  const canal = map.water[0];
  for (let x = -30; x < 30; ) {
    const w = 0.6 + rand(rng) * 0.5;
    const mid = x + w / 2;
    x += w;
    if (canal && Math.abs(mid - canal.x) < canal.w + w) continue;
    list.push(box(w - 0.04, 0.34 + rand(rng) * 0.1, 0.56, dry(), mid, 0.18, FIELD.front + 0.55));
    if (rand(rng) < 0.85) list.push(box(w - 0.1, 0.28, 0.5, dry(), mid + 0.2, 0.5, FIELD.front + 0.55));
    if (rand(rng) < 0.34) lavender(mid, FIELD.front + 1.6 + rand(rng) * 1.2);
  }
  return list;
}

export function sea(time: IUniform<number>, gloom: IUniform<number>): Mesh {
  const material = new MeshPhongMaterial({ color: PAINT.sea, shininess: 50, specular: "#16303a" });
  // Short bright strokes that drift, as a painter would put them, and foam along the quay.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.uniforms.gloom = gloom;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSea;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSea = (modelMatrix * vec4(position, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSea;\nuniform float time;\nuniform float gloom;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 p = vSea;
        float swell = sin(p.x * 0.35 + time * 0.5) * 0.5 + sin(p.y * 1.1 - time * 0.7 + p.x * 0.18) * 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.07, 0.13), smoothstep(-9.0, -20.0, p.y) * 0.8 + gloom * 0.25);
        diffuseColor.rgb += swell * vec3(0.004, 0.022, 0.026);
        float row = p.y * 1.7 + sin(p.x * 0.5 + time * 0.4) * 0.35 - time * 0.22;
        float id = floor(row);
        float seed = fract(sin(id * 91.7) * 4375.5);
        float along = p.x * 0.42 + seed * 17.0 + time * (seed - 0.5) * 0.5;
        float dash = smoothstep(0.62, 0.8, sin(along * 2.0) * sin(along * 0.73 + seed * 6.0));
        float line = 1.0 - smoothstep(0.05, 0.13, abs(fract(row) - 0.5));
        diffuseColor.rgb += dash * line * vec3(0.2, 0.36, 0.38) * (1.0 - gloom * 0.5);
        float wash = -7.75 - (0.28 + 0.16 * sin(p.x * 1.7 + time * 1.4) + 0.12 * sin(p.x * 3.9 - time));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.85, 0.8), smoothstep(wash - 0.05, wash + 0.12, p.y) * step(p.y, -7.5) * 0.65);`,
      );
  };
  const mesh = new Mesh(new PlaneGeometry(110, 60), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, WATER, -8);
  mesh.receiveShadow = true;
  return mesh;
}
