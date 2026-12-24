import { createRng, type Rng, randRange, seatLook } from "@gamerr/kit";
import {
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import type { Bed, Garden } from "../sim/garden.ts";
import { grid, place } from "../sim/grid.ts";
import { CORNER, flagPicture, hexagon, merge, signPicture, TOP, tint } from "./shapes.ts";

const FLOWERS = 8;
const GREENS = ["#7fae45", "#74a33f", "#87b54c"];
const BUD = new Color("#f3ead2");

/** Everything that does not walk: the slab of garden, its beds and the homes of the players. */
export class Lawn {
  readonly group = new Group();
  private readonly beds: readonly Bed[];
  private readonly radius: number;
  private readonly petals: InstancedMesh;
  private readonly flags: { pole: Group; cloth: Mesh; seat: number; rise: number }[] = [];
  private readonly pictures = new Map<number, MeshBasicMaterial>();
  private readonly owners: number[];
  private readonly bloom: number[];
  private readonly spots: { x: number; z: number; tall: number; turn: number }[] = [];
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor(garden: Garden, homes: readonly { seat: number; home: number }[], shadows: boolean, detailed: boolean) {
    const rng = createRng(garden.radius * 97 + garden.ground.length);
    this.beds = garden.beds;
    this.radius = garden.radius;
    this.owners = garden.beds.map(() => -1);
    this.bloom = garden.beds.map(() => 0);
    this.terrace(garden.radius, rng, shadows);
    this.tiles(garden, rng, shadows, detailed);

    const petal = merge([
      ...Array.from({ length: 5 }, (_, i) => {
        const leaf = new SphereGeometry(0.075, 6, 5).scale(1, 0.4, 0.75).translate(0.085, 0, 0);
        return tint(leaf.rotateY((i / 5) * Math.PI * 2), "#ffffff");
      }),
      tint(new SphereGeometry(0.05, 6, 5), "#5a3a14", 0, 0.025, 0),
    ]);
    this.petals = new InstancedMesh(petal, glazed(), garden.beds.length * FLOWERS);
    this.petals.castShadow = shadows;
    const stems: Matrix4[] = [];
    for (const bed of garden.beds) {
      const { x, y } = place(grid(garden.radius), bed.cell);
      for (let i = 0; i < FLOWERS; i++) {
        const a = (i / FLOWERS) * Math.PI * 2 + 0.2;
        const spot = {
          x: x + Math.cos(a) * 0.37,
          z: y + Math.sin(a) * 0.37,
          tall: randRange(rng, 0.16, 0.26) * (bed.points > 1 ? 1.5 : 1),
          turn: randRange(rng, 0, 6),
        };
        this.spots.push(spot);
        stems.push(new Matrix4().makeScale(1, spot.tall, 1).setPosition(spot.x, TOP + spot.tall / 2, spot.z));
      }
    }
    this.group.add(this.petals, instanced(new CylinderGeometry(0.018, 0.022, 1, 5), "#3f7a35", stems, false));

    for (const { seat } of homes)
      this.pictures.set(seat, new MeshBasicMaterial({ map: flagPicture(seat), side: DoubleSide }));
    for (const bed of garden.beds) {
      const { x, y } = place(grid(garden.radius), bed.cell);
      const pole = new Group();
      pole.position.set(x + 0.36, TOP, y - 0.3);
      const stick = new Mesh(
        new CylinderGeometry(0.018, 0.018, 0.95, 5),
        new MeshStandardMaterial({ color: "#efe2c4" }),
      );
      stick.position.y = 0.47;
      const cloth = new Mesh(new PlaneGeometry(0.46, 0.42), this.pictures.values().next().value as MeshBasicMaterial);
      cloth.position.x = 0.24;
      pole.add(stick, cloth);
      pole.visible = false;
      this.group.add(pole);
      this.flags.push({ pole, cloth, seat: -1, rise: 0 });
    }
    for (const { seat, home } of homes) this.house(garden, seat, home, shadows);
    const best = garden.beds.find((b) => b.points > 1);
    if (best) this.sign(place(grid(garden.radius), best.cell), best.points);
    this.paint(0, true);
  }

  /** The bed that pays more says so. */
  private sign(at: { x: number; y: number }, points: number): void {
    const sign = new Mesh(new PlaneGeometry(0.4, 0.3), new MeshBasicMaterial({ map: signPicture(`+${points}`) }));
    sign.position.set(at.x, TOP + 0.24, at.y + 0.5);
    sign.rotation.x = -0.7;
    this.group.add(sign);
  }

  /** Materials that are not on any mesh now. */
  dispose(): void {
    for (const material of this.pictures.values()) {
      material.map?.dispose();
      material.dispose();
    }
  }

  /** The flowers take the colour of their owner, one bed after the other. */
  update(dt: number, clock: number, still: boolean): void {
    this.paint(dt, false);
    this.flags.forEach((f, i) => {
      const owner = this.owners[i] as number;
      f.pole.visible = owner >= 0;
      if (owner < 0) return;
      if (f.seat !== owner) {
        f.seat = owner;
        f.rise = 0;
        f.cloth.material = this.pictures.get(owner) as MeshBasicMaterial;
      }
      f.rise = Math.min(1, f.rise + dt * 2.5);
      f.cloth.position.y = 0.25 + 0.5 * f.rise;
      f.cloth.rotation.y = still ? 0 : Math.sin(clock * 2.4 + i) * 0.25;
    });
  }

  /** Called when a bed changes hands on the screen. */
  own(cell: number, seat: number): void {
    const i = this.beds.findIndex((b) => b.cell === cell);
    if (i < 0) return;
    this.owners[i] = seat;
    this.bloom[i] = 0;
    const color = new Color(seatLook(seat).color);
    for (let k = 0; k < FLOWERS; k++) this.petals.setColorAt(i * FLOWERS + k, color);
    if (this.petals.instanceColor) this.petals.instanceColor.needsUpdate = true;
  }

  private paint(dt: number, first: boolean): void {
    let moved = first;
    this.beds.forEach((_, i) => {
      const before = this.bloom[i] as number;
      if (before >= 1 && !first) return;
      moved = true;
      const now = Math.min(1, before + dt * 1.6);
      this.bloom[i] = now;
      for (let k = 0; k < FLOWERS; k++) {
        const s = this.spots[i * FLOWERS + k] as (typeof this.spots)[number];
        const t = Math.min(1, Math.max(0, now * 2 - k / FLOWERS));
        const open = (this.owners[i] as number) < 0 ? 0.55 : 0.55 + 0.75 * t + Math.sin(t * Math.PI) * 0.6;
        this.at.set(s.x, TOP + s.tall, s.z);
        this.turn.setFromAxisAngle(this.up, s.turn);
        this.petals.setMatrixAt(i * FLOWERS + k, this.matrix.compose(this.at, this.turn, this.size.setScalar(open)));
        if (first) this.petals.setColorAt(i * FLOWERS + k, BUD);
      }
    });
    if (moved) this.petals.instanceMatrix.needsUpdate = true;
  }

  private terrace(radius: number, rng: Rng, shadows: boolean): void {
    const floor: Matrix4[] = [];
    const shades: string[] = [];
    const size = 1.9;
    for (let row = -8; row <= 7; row++)
      for (let col = -9; col <= 9; col++) {
        floor.push(
          new Matrix4().setPosition(
            col * size + (row % 2 === 0 ? 0 : size / 2),
            -0.42 + randRange(rng, -0.015, 0.015),
            row * size,
          ),
        );
        shades.push(["#a9583a", "#9f5135", "#b26240", "#974b32"][Math.floor(randRange(rng, 0, 4))] as string);
      }
    const slab = tint(
      new CylinderGeometry(1, 1.02, 0.1, 4).rotateY(Math.PI / 4).scale(size * 0.69, 1, size * 0.69),
      "#ffffff",
    );
    const tiles = instanced(slab, "#ffffff", floor, false, shades);
    tiles.receiveShadow = shadows;
    const joints = new Mesh(
      new PlaneGeometry(60, 50).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({ color: "#5d3226" }),
    );
    joints.position.y = -0.46;
    // The slab of garden, with a wooden edge.
    const wide = radius + 0.98;
    const frame = new Mesh(
      merge([
        tint(new CylinderGeometry(wide, wide, 0.42, 6, 1).rotateY(Math.PI / 6), "#7a4a2a", 0, -0.2, 0),
        tint(new CylinderGeometry(wide - 0.12, wide - 0.12, 0.02, 6).rotateY(Math.PI / 6), "#4a2f1e", 0, 0.03, 0),
      ]),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    );
    frame.castShadow = frame.receiveShadow = shadows;
    this.group.add(joints, tiles, frame);
  }

  private tiles(garden: Garden, rng: Rng, shadows: boolean, detailed: boolean): void {
    const g = grid(garden.radius);
    const spots = { lawn: [] as Matrix4[], bed: [] as Matrix4[], pond: [] as Matrix4[], hedge: [] as Matrix4[] };
    const greens: string[] = [];
    const rocks: Matrix4[] = [];
    const leaves: Matrix4[] = [];
    const leafShades: string[] = [];
    const tufts: Matrix4[] = [];
    const pads: Matrix4[] = [];
    const lump = (x: number, y: number, z: number, s: number, flat = 1) =>
      new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), randRange(rng, 0, 6)),
        new Vector3(s, s * flat, s),
      );
    garden.ground.forEach((ground, cell) => {
      const { x, y: z } = place(g, cell);
      const here = new Matrix4().setPosition(x, 0, z);
      if (garden.beds.some((b) => b.cell === cell)) {
        spots.bed.push(here);
        return;
      }
      if (ground === "pond") {
        spots.pond.push(here);
        pads.push(lump(x + randRange(rng, -0.2, 0.2), 0.145, z + randRange(rng, -0.2, 0.2), randRange(rng, 0.7, 1.1)));
        return;
      }
      spots.lawn.push(here);
      greens.push(GREENS[Math.floor(randRange(rng, 0, GREENS.length))] as string);
      if (ground === "stone") {
        rocks.push(
          lump(x, TOP + 0.16, z + 0.02, 0.4, 0.95),
          lump(x - 0.26, TOP + 0.06, z + 0.2, 0.2),
          lump(x + 0.28, TOP + 0.05, z - 0.12, 0.18),
        );
      } else if (ground === "hedge") {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          // Low in front, so that nobody disappears in it.
          const s = (Math.sin(a) > 0.3 ? 0.13 : 0.17) + randRange(rng, -0.01, 0.02);
          leaves.push(lump(x + Math.cos(a) * 0.41, TOP + s * 0.7, z + Math.sin(a) * 0.41, s, 1.15));
          leafShades.push(["#2c6136", "#35703c", "#275a33"][i % 3] as string);
        }
      } else if (detailed) {
        for (let i = 0; i < 3; i++) {
          const a = randRange(rng, 0, 6.28);
          tufts.push(lump(x + Math.cos(a) * 0.4, TOP + 0.04, z + Math.sin(a) * 0.4, randRange(rng, 0.7, 1.2)));
        }
      }
    });
    const r = CORNER * 0.965;
    const turf = hexagon([
      [r, 0],
      [r, TOP - 0.05],
      [r - 0.05, TOP],
      [0, TOP],
    ]);
    const soil = merge([
      tint(
        hexagon([
          [r, 0],
          [r, TOP],
          [r - 0.09, TOP],
          [r - 0.09, TOP - 0.06],
        ]),
        "#c98a55",
      ),
      tint(
        hexagon([
          [r - 0.08, TOP - 0.03],
          [0, TOP],
        ]),
        "#6b3f28",
      ),
    ]);
    const basin = merge([
      tint(
        hexagon([
          [r, 0],
          [r, TOP - 0.02],
          [r - 0.07, TOP - 0.02],
          [r - 0.12, 0.08],
        ]),
        "#b9b4a4",
      ),
      tint(
        hexagon([
          [r - 0.08, 0.13],
          [0, 0.13],
        ]),
        "#2f9ac4",
      ),
    ]);
    const blade = merge(
      [-0.5, 0, 0.5].map((a) => tint(new ConeGeometry(0.02, 0.13, 3).rotateZ(a), "#a5cf5c", a * 0.05, 0.04, 0)),
    );
    const lawn = instanced(turf, "#ffffff", spots.lawn, false, greens);
    const parts = [
      lawn,
      instanced(soil, null, spots.bed, false),
      instanced(basin, null, spots.pond, false, undefined, 0.12),
      instanced(new IcosahedronGeometry(1, 1), "#a29c8e", rocks, shadows),
      instanced(new IcosahedronGeometry(1, 1), "#ffffff", leaves, shadows, leafShades),
      instanced(new CylinderGeometry(0.13, 0.13, 0.012, 9, 1, false, 0.4, 5.6), "#5fa04a", pads, false),
      instanced(blade, null, tufts, false),
    ];
    for (const p of parts) p.receiveShadow = shadows;
    this.group.add(...parts.filter((p) => p.count > 0));
  }

  /** A toadstool outside the fence behind the home hex, which has a ring in the player's colour. */
  private house(garden: Garden, seat: number, home: number, shadows: boolean): void {
    const [cell] = garden.homes[home] as [number, number, number];
    const { x, y: z } = place(grid(this.radius), cell);
    const { color } = seatLook(seat);
    const far = Math.hypot(x, z);
    const cap = new SphereGeometry(0.62, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1);
    const dots = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const a = i * 0.95;
      const down = i % 2 === 0 ? 0.75 : 1.15;
      return tint(
        new SphereGeometry(0.085, 7, 5),
        "#fff6e2",
        Math.sin(down) * Math.cos(a) * 0.61,
        0.62 + Math.cos(down) * 0.52,
        Math.sin(down) * Math.sin(a) * 0.61,
      );
    });
    const house = new Mesh(
      merge([
        tint(cap, color, 0, 0.62, 0),
        tint(new CylinderGeometry(0.6, 0.3, 0.08, 18), "#efe0c0", 0, 0.6, 0),
        tint(new CylinderGeometry(0.27, 0.35, 0.75, 14), "#f6ead0", 0, 0.28, 0),
        tint(
          new CylinderGeometry(0.13, 0.13, 0.03, 12).rotateX(Math.PI / 2).scale(1, 1.35, 1),
          "#6b3a22",
          0,
          0.17,
          0.33,
        ),
        tint(new SphereGeometry(0.02, 5, 4), "#f0c850", 0.07, 0.17, 0.35),
        ...dots,
      ]),
      glazed(),
    );
    house.position.set(x + (x / far) * 1.12, -0.05, z + (z / far) * 1.12);
    house.castShadow = house.receiveShadow = shadows;
    const mat = new Mesh(
      hexagon([
        [CORNER * 0.9, 0],
        [CORNER * 0.72, 0],
      ]),
      new MeshStandardMaterial({ color, side: DoubleSide, roughness: 0.6 }),
    );
    mat.position.set(x, TOP + 0.012, z);
    this.group.add(house, mat);
  }
}

/** Glazed clay: painted, smooth, with a soft shine. */
export const glazed = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0 });

function instanced(
  geometry: BufferGeometry,
  color: string | null,
  at: readonly Matrix4[],
  shadows: boolean,
  shades?: readonly string[],
  roughness = 0.8,
): InstancedMesh {
  const material = new MeshStandardMaterial(color ? { color, roughness } : { vertexColors: true, roughness });
  const mesh = new InstancedMesh(geometry, material, at.length);
  at.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    if (shades) mesh.setColorAt(i, new Color(shades[i]));
  });
  mesh.castShadow = shadows;
  return mesh;
}
