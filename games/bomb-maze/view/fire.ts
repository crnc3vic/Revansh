import { clamp, seatLook } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  type Camera,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Vector3,
} from "three";
import { type Charge, type State, squares } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import { DIRS, MID_C, MID_R } from "../sim/tables.ts";
import { merge, star, tint } from "./shapes.ts";

const MAX_CHARGES = 40;
const MAX_FIRE = 420;
const UP = new Vector3(0, 1, 0);
const FLAT = new Quaternion();

/** Charges with their cords, and the paper stars that they turn into. */
export class Fire {
  readonly group = new Group();
  private readonly tubes: InstancedMesh;
  private readonly zones: InstancedMesh;
  private readonly cords: InstancedMesh;
  private readonly heads: InstancedMesh;
  private readonly glow: InstancedMesh;
  private readonly outer: InstancedMesh;
  private readonly inner: InstancedMesh;
  private readonly lights: PointLight[];
  private readonly used = new Map<InstancedMesh, number>();
  private readonly matrix = new Matrix4();
  private readonly place = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();
  private readonly tilt = new Quaternion();
  private readonly color = new Color();
  private readonly cream = new Color("#fff4cf");

  constructor(lights: number) {
    const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.zones = this.many(
      flat,
      MAX_CHARGES * 5,
      new MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }),
    );
    this.cords = this.many(new BoxGeometry(1, 0.07, 1), MAX_CHARGES * 4, new MeshBasicMaterial());
    this.tubes = this.many(tubeShape(), MAX_CHARGES, new MeshLambertMaterial({ vertexColors: true }));
    this.tubes.castShadow = true;
    this.heads = this.many(star(5, 0.24, 0.1), MAX_CHARGES * 4, new MeshBasicMaterial({ color: "#fff4cf" }));
    this.glow = this.many(flat, MAX_FIRE, new MeshBasicMaterial());
    this.outer = this.many(star(9, 0.72, 0.42), MAX_FIRE, new MeshBasicMaterial());
    this.inner = this.many(star(7, 0.44, 0.22), MAX_FIRE, new MeshBasicMaterial());
    this.lights = Array.from({ length: lights }, () => new PointLight("#ffffff", 0, 7, 1.4));
    for (const light of this.lights) this.group.add(light);
  }

  update(state: Readonly<State>, time: number, camera: Camera): void {
    this.used.clear();
    this.tilt.copy(camera.quaternion);
    for (const charge of state.charges) this.charge(charge, time);
    state.blasts.forEach((blast, k) => {
      const age = 1 - blast.time / RULES.fire;
      const pop = Math.min(1, age * 7) * (1 + 0.25 * Math.max(0, 1 - age * 4));
      // Full size for as long as it is deadly, and only the last moment shrinks.
      const fade = age < 0.8 ? 1 : 1 - (age - 0.8) / 0.2;
      this.color.set(seatLook(blast.owner).color);
      squares(blast).forEach(([c, r], i) => {
        const x = c - MID_C;
        const z = r - MID_R;
        this.put(this.glow, x, 0.04 + k * 0.0004, z, FLAT, 0.96 * fade, 1, 0.96 * fade, this.color);
        this.turn.setFromAxisAngle(this.place.set(0, 0, 1), i * 1.7 + time * 3);
        this.turn.premultiply(this.tilt);
        const size = pop * fade * (i === 0 ? 1.35 : 1);
        this.put(this.outer, x, 0.5, z, this.turn, size, size, size, this.color);
        this.put(this.inner, x, 0.66, z + 0.06, this.turn, size, size, size, this.cream);
      });
    });
    const newest = state.blasts.slice(-this.lights.length);
    this.lights.forEach((light, i) => {
      const blast = newest[i];
      light.intensity = blast ? 16 * (blast.time / RULES.fire) : 0;
      if (!blast) return;
      light.color.set(seatLook(blast.owner).color).lerp(this.cream, 0.5);
      light.position.set(blast.c - MID_C, 1.4, blast.r - MID_R);
    });
    for (const mesh of [this.zones, this.cords, this.tubes, this.heads, this.glow, this.outer, this.inner]) {
      mesh.count = this.used.get(mesh) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private charge(b: Readonly<Charge>, time: number): void {
    const x = b.c - MID_C;
    const z = b.r - MID_R;
    const left = clamp(b.fuse / RULES.fuse, 0, 1);
    const color = this.color.set(seatLook(b.owner).color);
    // The coloured lane grows wider until it fills the squares that will burn.
    const wide = 0.42 + (1 - left) * 0.5;
    this.put(this.zones, x, 0.012, z, FLAT, wide, 1, wide, color);
    DIRS.forEach(([dx, dy], i) => {
      const arm = b.arms[i] as number;
      if (arm === 0) return;
      const from = wide / 2;
      const long = arm + 0.46 - from;
      const mid = from + long / 2;
      this.put(this.zones, x + dx * mid, 0.012, z + dy * mid, FLAT, dx ? long : wide, 1, dy ? long : wide, color);
      const cord = (arm + 0.3) * left;
      this.put(
        this.cords,
        x + (dx * cord) / 2,
        0.06,
        z + (dy * cord) / 2,
        FLAT,
        dx ? cord : 0.11,
        1,
        dy ? cord : 0.11,
        this.cream,
      );
      this.turn.setFromAxisAngle(this.place.set(0, 0, 1), time * 9 + i);
      this.turn.premultiply(this.tilt);
      const flicker = 0.8 + 0.4 * Math.sin(time * 40 + i * 2);
      this.put(this.heads, x + dx * cord, 0.16, z + dy * cord, this.turn, flicker, flicker, flicker, this.cream);
    });
    const beat = Math.sin((1 - left) ** 2 * 34) * 0.07 + (b.lit ? 0.25 : 0);
    const drop = Math.min(1, b.age * 9);
    this.turn.setFromAxisAngle(UP, b.c + b.r);
    this.put(this.tubes, x, (1 - drop) * 0.5, z, this.turn, 1 + beat, drop * (1 - beat * 0.6), 1 + beat, color);
  }

  private put(
    mesh: InstancedMesh,
    x: number,
    y: number,
    z: number,
    turn: Quaternion,
    sx: number,
    sy: number,
    sz: number,
    color: Color,
  ): void {
    const i = this.used.get(mesh) ?? 0;
    if (i >= mesh.instanceMatrix.count) return;
    this.used.set(mesh, i + 1);
    mesh.setMatrixAt(i, this.matrix.compose(this.place.set(x, y, z), turn, this.size.set(sx, sy, sz)));
    mesh.setColorAt(i, color);
  }

  private many(geometry: BufferGeometry, count: number, material: Material): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    // Creates the colours now, so that the shader is ready before the first charge.
    mesh.setColorAt(0, this.cream);
    this.group.add(mesh);
    return mesh;
  }
}

/** A stubby firework: a striped paper tube with a pointed cap. White parts take the owner's colour. */
function tubeShape(): BufferGeometry {
  return merge([
    tint(new CylinderGeometry(0.27, 0.27, 0.5, 14), "#ffffff", 0, 0.27, 0),
    tint(new CylinderGeometry(0.285, 0.285, 0.09, 14), "#3a3532", 0, 0.16, 0),
    tint(new CylinderGeometry(0.285, 0.285, 0.09, 14), "#3a3532", 0, 0.38, 0),
    tint(new CylinderGeometry(0, 0.36, 0.38, 14), "#ffffff", 0, 0.7, 0),
  ]);
}
