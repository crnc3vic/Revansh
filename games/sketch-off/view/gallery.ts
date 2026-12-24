import {
  AdditiveBlending,
  type BufferGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshMatcapMaterial,
  Path,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  type Texture,
  TorusGeometry,
} from "three";
import { bake } from "./bake.ts";
import { beam, linen, wall } from "./paint.ts";

/** The camera is this far from the wall, and one unit on the wall is 100 pixels of the stage. */
export const DISTANCE = 22;

/** Turns a place on the stage in pixels into a place at depth `z`. */
export const at = (px: number, py: number, z = 0): [number, number, number] => {
  const s = (DISTANCE - z) / DISTANCE / 100;
  return [(px - 960) * s, (540 - py) * s, z];
};

export const FRAMES = [
  { x: 525, y: 446 },
  { x: 1395, y: 446 },
] as const;
/** Side of the canvas, and half the outer side of the frame, in units. */
export const CANVAS = 5;
const OUTER = 3.02;

/** One gilded frame with its canvas and the cloth that hides it between rounds. */
export class Frame {
  readonly group = new Group();
  private readonly gilt: MeshMatcapMaterial;
  private readonly cloth: Mesh<BufferGeometry, MeshMatcapMaterial>;
  private readonly light: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly page: MeshBasicMaterial;
  private fall = 0;
  private glow = 1;

  constructor(side: 0 | 1, gold: Texture, clay: Texture, fancy: boolean) {
    const { x, y } = FRAMES[side];
    this.group.position.set(...at(x, y));
    const gilt = new MeshMatcapMaterial({ matcap: gold });
    const wood = new Group();
    this.group.add(wood);
    this.page = new MeshBasicMaterial({ map: linen() });
    const page = new Mesh(new PlaneGeometry(CANVAS, CANVAS), this.page);
    page.position.z = 0.02;
    this.group.add(page);

    const half = CANVAS / 2;
    for (const [inner, outer, depth, z, bevel] of [
      [half - 0.02, half + 0.16, 0.06, 0.02, 0.05],
      [half + 0.12, half + 0.36, 0.2, 0, 0.09],
      [half + 0.34, OUTER - 0.05, 0.1, 0, 0.06],
    ] as const) {
      const mesh = new Mesh(ring(inner + bevel, outer - bevel, depth, bevel), gilt);
      mesh.position.z = z;
      wood.add(mesh);
    }
    // Shells on the corners and in the middle of each side.
    const bead = new SphereGeometry(0.2, 14, 10);
    const curl = new TorusGeometry(0.2, 0.07, 8, 18);
    const mid = half + 0.26;
    for (const sx of [-1, 0, 1]) {
      for (const sy of [-1, 0, 1]) {
        if (sx === 0 && sy === 0) continue;
        const corner = sx !== 0 && sy !== 0;
        const shell = new Mesh(bead, gilt);
        shell.position.set(sx * mid, sy * mid, 0.28);
        shell.scale.set(corner ? 1.25 : sy === 0 ? 0.7 : 1.5, corner ? 1.25 : sy === 0 ? 1.5 : 0.7, 0.6);
        wood.add(shell);
        if (!corner) continue;
        for (const [ox, oy] of [
          [-0.42, 0.04],
          [0.04, -0.42],
        ] as const) {
          const c = new Mesh(curl, gilt);
          c.position.set(sx * (mid + ox), sy * (mid + oy), 0.24);
          wood.add(c);
        }
      }
    }
    this.gilt = bake(wood, gold);

    this.cloth = new Mesh(folds(), new MeshMatcapMaterial({ matcap: clay, color: "#2c4a86" }));
    this.cloth.position.z = 0.75;
    this.group.add(this.cloth);

    this.light = new Mesh(
      new PlaneGeometry(6.6, 7.6),
      new MeshBasicMaterial({ map: beam(), blending: AdditiveBlending, transparent: true, depthWrite: false }),
    );
    this.light.position.set(0, 0.7, 1.1);
    this.light.visible = fancy;
    this.group.add(this.light);
  }

  /** `covered` pulls the cloth up or lets it fall. `bright` is 0 for the page that lost and 1 otherwise. */
  update(covered: boolean, bright: number, dt: number): void {
    this.fall = Math.max(0, Math.min(1, this.fall + (covered ? -dt * 2.6 : dt * 1.7)));
    const drop = covered ? 1 - (1 - this.fall) ** 2 : this.fall ** 2;
    this.cloth.visible = this.fall < 1;
    this.cloth.position.y = -drop * 7;
    this.cloth.scale.set(1 - drop * 0.25, 1 - drop * 0.35, 1 + drop);
    this.glow += (bright - this.glow) * (1 - Math.exp(-6 * dt));
    const shade = 0.42 + this.glow * 0.58;
    this.gilt.color.setScalar(shade);
    this.page.color.setScalar(shade);
    this.light.material.opacity = this.glow * 0.55;
  }
}

function ring(inner: number, outer: number, depth: number, bevel: number): ExtrudeGeometry {
  const box = <T extends Path>(path: T, r: number): T => {
    path.moveTo(-r, -r);
    path.lineTo(r, -r);
    path.lineTo(r, r);
    path.lineTo(-r, r);
    path.closePath();
    return path;
  };
  const shape = box(new Shape(), outer);
  shape.holes.push(box(new Path(), inner));
  return new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
}

/** Hanging velvet: deeper folds towards the bottom, and a hem that is not straight. */
function folds(): BufferGeometry {
  const geometry = new PlaneGeometry(6, 6.1, 72, 14);
  const p = geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const low = (3.05 - y) / 6.1;
    const wave = Math.sin(x * 5.2 + Math.sin(x * 1.7) * 1.4);
    p.setZ(i, wave * (0.05 + low * 0.24));
    p.setX(i, x * (1 - low * 0.03) + Math.sin(x * 3 + low * 2) * 0.04);
    p.setY(i, y + low * Math.sin(x * 5.2 + 0.6) * 0.08 - low * low * Math.cos(x * 0.5) * 0.12);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildWall(): Mesh {
  const texture = wall(FRAMES.map(({ x, y }) => ({ x, y, half: OUTER * 100 })));
  // A little larger than the stage, because the camera moves.
  const mesh = new Mesh(new PlaneGeometry(22, 13), new MeshBasicMaterial({ map: texture }));
  mesh.position.z = -0.05;
  return mesh;
}
