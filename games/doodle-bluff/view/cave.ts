import { createRng, rand } from "@gamerr/kit";
import { AdditiveBlending, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry } from "three";
import { glow, wall } from "./paint.ts";

/** Distance of the camera from the wall. At the wall 100 stage pixels are one unit. */
export const DISTANCE = 20;

/** Where a stage pixel lies at a height `z` above the wall. */
export function at(px: number, py: number, z = 0): [number, number, number] {
  const s = (DISTANCE - z) / DISTANCE;
  return [((px - 960) / 100) * s, ((540 - py) / 100) * s, z];
}

interface Ember {
  x: number;
  speed: number;
  start: number;
  sway: number;
  size: number;
}

/** The wall, the breath of the fire on it, and embers. */
export class Cave {
  readonly group = new Group();
  private readonly fire: MeshBasicMaterial;
  private readonly embers: InstancedMesh;
  private readonly paths: Ember[];
  private readonly matrix = new Matrix4();
  /** 0 to 1. The fire grows with it. */
  heat = 0;

  constructor(embers: number) {
    this.group.add(new Mesh(new PlaneGeometry(22, 13), new MeshBasicMaterial({ map: wall() })));
    this.fire = new MeshBasicMaterial({
      map: glow("rgba(255,140,50,0.55)"),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const breath = new Mesh(new PlaneGeometry(26, 13), this.fire);
    breath.position.set(0, -5, 0.02);
    this.group.add(breath);
    const rng = createRng(5);
    this.paths = Array.from({ length: embers }, () => ({
      x: rand(rng) * 20 - 10,
      speed: 0.5 + rand(rng) * 0.7,
      start: rand(rng) * 12,
      sway: rand(rng) * 6,
      size: 0.05 + rand(rng) * 0.07,
    }));
    this.embers = new InstancedMesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({
        map: glow("rgba(255,190,90,1)"),
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
      Math.max(1, embers),
    );
    this.embers.count = embers;
    this.embers.frustumCulled = false;
    this.group.add(this.embers);
  }

  update(time: number, still: boolean): void {
    // Slow and shallow, so it never counts as a flash.
    const flicker = still
      ? 0
      : Math.sin(time * 5.1) * 0.05 + Math.sin(time * 8.3 + 1) * 0.04 + Math.sin(time * 1.7) * 0.06;
    this.fire.opacity = 0.62 + flicker + this.heat * 0.3;
    this.paths.forEach((e, i) => {
      const y = ((e.start + time * e.speed) % 12) - 6;
      const size = e.size * Math.max(0, 1 - (y + 6) / 12) * 1.6;
      this.matrix.makeScale(size, size, 1);
      this.matrix.setPosition(e.x + Math.sin(time * 0.9 + e.sway) * 0.35, y, 0.6);
      this.embers.setMatrixAt(i, this.matrix);
    });
    this.embers.instanceMatrix.needsUpdate = true;
  }
}
