import {
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  MeshPhongMaterial,
  Quaternion,
  Vector3,
} from "three";
import { CRACKED, GONE, SPOTS, TILE, TILE_COUNT } from "../sim/floor.ts";
import type { State } from "../sim/index.ts";
import { crackFace, glazeFace, PAINT } from "./paint.ts";

const THICK = 1;
const RISE = 0.9;
const SINK = 1.3;

/** The breakable floor. Draws every tile where the simulation has it, and lets lost ones sink. */
export class Tiles {
  readonly group = new Group();
  private readonly tops: InstancedMesh;
  private readonly cracks: InstancedMesh;
  /** Height of each tile: 0 is in place. */
  private readonly age = new Float32Array(TILE_COUNT);
  private readonly was = new Uint8Array(TILE_COUNT);
  private readonly sinking = new Float32Array(TILE_COUNT).fill(-1);
  private floor = 0;
  private time = 0;
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly turn = new Quaternion();
  private readonly euler = new Euler();
  private readonly one = new Vector3(1, 1, 1);
  private readonly none = new Matrix4().makeScale(0, 0, 0);
  private readonly color = new Color();
  private readonly base: Color[];
  private readonly hot = new Color("#e2703a");

  constructor() {
    const r = TILE * 0.975;
    const prism = new CylinderGeometry(r, r * 0.94, THICK, 6);
    const glaze = new MeshPhongMaterial({ map: glazeFace(), shininess: 95, specular: "#5a5a52" });
    const clay = new MeshLambertMaterial({ color: PAINT.clay });
    this.tops = new InstancedMesh(prism, [clay, glaze, clay], TILE_COUNT);
    this.tops.castShadow = this.tops.receiveShadow = true;
    const face = new CylinderGeometry(r, r, 0.02, 6, 1, false);
    this.cracks = new InstancedMesh(
      face,
      new MeshLambertMaterial({ map: crackFace(), transparent: true, depthWrite: false }),
      TILE_COUNT,
    );
    // Three glazes, laid so that no two neighbours are alike.
    const glazes = [PAINT.glaze, PAINT.sea, "#c7b795"].map((c) => new Color(c));
    this.base = SPOTS.map((_, i) => {
      const row = Math.floor(i / 17);
      const col = i % 17;
      return glazes[(((col - Math.floor(row / 2) * 1 + (row % 2) + row) % 3) + 3) % 3] as Color;
    });
    for (const mesh of [this.tops, this.cracks]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      for (let i = 0; i < TILE_COUNT; i++) mesh.setMatrixAt(i, this.none);
      this.group.add(mesh);
    }
    for (let i = 0; i < TILE_COUNT; i++) this.tops.setColorAt(i, this.base[i] as Color);
  }

  update(state: Readonly<State>, dt: number): void {
    this.time += dt;
    if (state.floor !== this.floor) {
      const first = this.floor === 0;
      this.floor = state.floor;
      for (let i = 0; i < TILE_COUNT; i++) {
        const s = SPOTS[i] as (typeof SPOTS)[0];
        this.age[i] = first ? RISE : -Math.hypot(s.x, s.y) * 0.03;
        this.was[i] = GONE;
        this.sinking[i] = -1;
      }
    }
    for (let i = 0; i < TILE_COUNT; i++) {
      const tile = state.tiles[i] as number;
      const spot = SPOTS[i] as (typeof SPOTS)[0];
      if (tile === GONE) {
        if (this.was[i] !== GONE) this.sinking[i] = 0;
        this.was[i] = GONE;
        const t = this.sinking[i] as number;
        this.cracks.setMatrixAt(i, this.none);
        if (t < 0 || t > SINK) {
          this.tops.setMatrixAt(i, this.none);
          continue;
        }
        this.sinking[i] = t + dt;
        const lean = Math.min(1, t * 1.6);
        this.at.set(spot.x, -THICK / 2 - t * t * 9, -spot.y);
        this.turn.setFromEuler(this.euler.set(Math.sin(i * 7.3) * lean, 0, Math.cos(i * 3.1) * lean));
        this.tops.setMatrixAt(i, this.matrix.compose(this.at, this.turn, this.one));
        continue;
      }
      this.was[i] = tile;
      this.age[i] = Math.min(RISE, (this.age[i] as number) + dt);
      const up = Math.max(0, this.age[i] as number) / RISE;
      const low = (1 - up) ** 3 * -4;
      const shaking = state.shaking[i] as number;
      const j = shaking > 0 ? 0.07 : 0;
      this.at.set(
        spot.x + Math.sin(this.time * 61 + i) * j,
        low - THICK / 2 - (shaking > 0 ? 0.12 : 0),
        -spot.y + Math.cos(this.time * 53 + i * 2) * j,
      );
      this.turn.setFromEuler(
        this.euler.set(Math.sin(this.time * 47 + i) * j * 0.8, 0, Math.cos(this.time * 43 + i) * j * 0.8),
      );
      this.tops.setMatrixAt(i, this.matrix.compose(this.at, this.turn, this.one));
      this.color.copy(this.base[i] as Color);
      if (shaking > 0) this.color.lerp(this.hot, 0.45 + 0.2 * Math.sin(this.time * 14));
      this.tops.setColorAt(i, this.color);
      if (tile === CRACKED || shaking > 0) {
        this.at.y += THICK / 2 + 0.012;
        this.turn.setFromAxisAngle(UP, (i % 6) * (Math.PI / 3));
        this.cracks.setMatrixAt(i, this.matrix.compose(this.at, this.turn, this.one));
      } else this.cracks.setMatrixAt(i, this.none);
    }
    this.tops.instanceMatrix.needsUpdate = true;
    this.cracks.instanceMatrix.needsUpdate = true;
    if (this.tops.instanceColor) this.tops.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.tops.dispose();
    this.cracks.dispose();
  }
}

const UP = new Vector3(0, 1, 0);
