import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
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
import { smallGull } from "./gull.ts";
import { merge, tint } from "./shapes.ts";

/** Tops of the rail and of the crates on which the writers land. At z = 0 one unit is 100 pixels. */
export const RAIL = -3.62;
export const CRATE = -1.98;
export const CRATE_Z = -0.9;
const WIRE = -1.5;
const WIRE_Z = -4;
/** Chips in a full pile, and its height. */
const CHIPS = 46;
const PILE = 0.62;

/** A harbour in the evening: sky, sea, a lighthouse, a wire for the audience, and the pier. */
export class Pier {
  readonly group = new Group();
  private readonly crates: Mesh[] = [];
  private readonly chips: InstancedMesh;
  private readonly crowd: InstancedMesh;
  private readonly beam: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly glints: InstancedMesh;
  private readonly at = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly up = new Vector3(0, 1, 0);
  private readonly spin: Quaternion[];
  private time = 0;
  /** Seconds of jumping left for the audience. */
  cheer = 0;

  constructor(columns: number) {
    const sky = new Mesh(backdrop(), new MeshBasicMaterial({ vertexColors: true, depthWrite: false }));
    sky.position.z = -14;
    sky.renderOrder = -2;
    const far = new Mesh(harbour(), new MeshBasicMaterial({ vertexColors: true }));
    far.position.z = -12;
    this.beam = new Mesh(
      ray(),
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.3,
        blending: AdditiveBlending,
        depthWrite: false,
        side: 2,
      }),
    );
    this.beam.position.set(11.05, 2.62, -12.2);
    this.glints = new InstancedMesh(
      new PlaneGeometry(1, 0.05),
      new MeshBasicMaterial({ color: "#ffb27a", transparent: true, opacity: 0.55 }),
      40,
    );
    this.glints.instanceMatrix.setUsage(DynamicDrawUsage);

    const wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const front = new Mesh(railing(), wood);
    front.receiveShadow = true;
    const wire = new Mesh(
      merge([
        tint(new CylinderGeometry(0.03, 0.03, 26, 6).rotateZ(Math.PI / 2), "#0d1526", 0, WIRE, WIRE_Z),
        ...[-11.6, 11.6].map((x) => tint(new CylinderGeometry(0.12, 0.15, 7, 8), "#22304a", x, WIRE - 3, WIRE_Z)),
      ]),
      wood,
    );
    for (let i = 0; i < columns; i++) {
      const crate = new Mesh(box(), wood);
      crate.receiveShadow = true;
      this.crates.push(crate);
      this.group.add(crate);
    }

    this.chips = new InstancedMesh(
      new BoxGeometry(0.11, 0.11, 0.56),
      new MeshStandardMaterial({ roughness: 0.6 }),
      CHIPS * columns,
    );
    this.chips.instanceMatrix.setUsage(DynamicDrawUsage);
    const golds = ["#ffd257", "#ffc238", "#f5a623", "#ffe08a"].map((c) => new Color(c));
    for (let i = 0; i < CHIPS * columns; i++) this.chips.setColorAt(i, golds[i % 4] as Color);
    this.spin = Array.from({ length: CHIPS }, (_, i) =>
      new Quaternion()
        .setFromAxisAngle(this.up, i * 2.4)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.sin(i * 7.3) * 0.5)),
    );

    this.crowd = new InstancedMesh(smallGull(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), 24);
    this.crowd.instanceMatrix.setUsage(DynamicDrawUsage);
    this.crowd.count = 0;
    for (const many of [this.chips, this.crowd, this.glints]) many.frustumCulled = false;
    this.group.add(sky, far, this.beam, this.glints, front, wire, this.chips, this.crowd);
  }

  /** Puts the crates at these places, one for each answer. */
  place(xs: readonly number[]): void {
    this.crates.forEach((crate, i) => {
      const x = xs[i];
      crate.visible = x !== undefined;
      if (x !== undefined) crate.position.set(x, CRATE, CRATE_Z);
    });
  }

  /**
   * Draws one pile per crate. `full` is 0 to 1 for each, and `fallen` is how much of it has landed.
   */
  pour(xs: readonly number[], full: readonly number[], fallen: number): void {
    let n = 0;
    xs.forEach((x, column) => {
      const count = Math.ceil(CHIPS * (full[column] ?? 0));
      const height = pileHeight(full[column] ?? 0);
      for (let i = 0; i < count; i++) {
        const land = i / count;
        const drop = Math.max(0, land * 0.75 + 0.25 - fallen);
        if (drop > 0.25) break;
        // A cone: low chips far out, the last ones in the middle on top.
        const reach = 0.82 * (1 - land * 0.75);
        this.spot.set(
          x + Math.cos(i * 2.4) * reach,
          CRATE + 0.06 + land * height + drop * drop * 60,
          CRATE_Z + 0.1 + Math.sin(i * 2.4) * reach * 0.6,
        );
        this.chips.setMatrixAt(n++, this.at.compose(this.spot, this.spin[i] as Quaternion, this.size.set(1, 1, 1)));
      }
    });
    this.chips.count = n;
    this.chips.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, still: boolean, audience: number): void {
    this.time += dt;
    const t = still ? 0 : this.time;
    this.cheer = Math.max(0, this.cheer - dt);
    this.beam.scale.x = Math.cos(t * 0.5);
    this.beam.material.opacity = 0.16 + Math.abs(Math.cos(t * 0.5)) * 0.12;

    this.turn.identity();
    for (let i = 0; i < 40; i++) {
      const row = i / 40;
      this.spot.set(Math.sin(i * 91.7) * (1 + row * 5), -1.2 - row * 3.4, -11.5);
      this.size.set((0.5 + row * 1.6) * (0.75 + Math.sin(t * 1.3 + i * 2.1) * 0.25), 1 + row, 1);
      this.glints.setMatrixAt(i, this.at.compose(this.spot, this.turn, this.size));
    }
    this.glints.instanceMatrix.needsUpdate = true;

    const seats = Math.min(24, audience);
    const gap = Math.min(1.5, 20 / Math.max(1, seats));
    for (let i = 0; i < seats; i++) {
      const jump = still ? 0 : Math.abs(Math.sin(this.cheer * 9 + i * 1.3)) * 0.35 * Math.min(1, this.cheer);
      this.spot.set((i - (seats - 1) / 2) * gap, WIRE + 0.02 + jump, WIRE_Z);
      this.turn.setFromAxisAngle(this.up, Math.sin(t * 0.6 + i * 2.2) * 0.5);
      this.crowd.setMatrixAt(i, this.at.compose(this.spot, this.turn, this.size.setScalar(0.95)));
    }
    this.crowd.count = seats;
    this.crowd.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
  }
}

export const pileHeight = (full: number) => PILE * full ** 0.7;

/** Sky and sea in one sheet, from bands of colour. */
function backdrop(): BufferGeometry {
  const bands: [number, string][] = [
    [9, "#131a3a"],
    [5, "#27285a"],
    [2.4, "#6b3a72"],
    [0.6, "#d8635f"],
    [-0.9, "#ffb066"],
    [-0.92, "#8a4c6c"],
    [-2.4, "#35396b"],
    [-9, "#141d3d"],
  ];
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i + 1 < bands.length; i++) {
    const [top, a] = bands[i] as [number, string];
    const [bottom, b] = bands[i + 1] as [number, string];
    const light = new Color(a);
    const deep = new Color(b);
    for (const [x, y, c] of [
      [-18, top, light],
      [-18, bottom, deep],
      [18, bottom, deep],
      [-18, top, light],
      [18, bottom, deep],
      [18, top, light],
    ] as const) {
      positions.push(x, y, 0);
      colors.push(c.r, c.g, c.b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return g;
}

/** The sun on the horizon, islands, and a lighthouse. */
function harbour(): BufferGeometry {
  const island = (x: number, w: number, h: number, c: string, z: number) =>
    tint(new CircleGeometry(1, 40, 0, Math.PI).scale(w, h, 1), c, x, -0.9, z);
  const plain = (g: BufferGeometry) => {
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    return g;
  };
  return merge(
    [
      tint(new CircleGeometry(1.7, 48, 0, Math.PI), "#ffe0a0", 0, -0.9, -1),
      island(-9, 6, 1.7, "#5b3566", -0.6),
      island(-13, 5, 2.6, "#432c5b", -0.4),
      island(7.5, 5, 1.1, "#5b3566", -0.6),
      island(12, 4.4, 1.9, "#33264f", -0.2),
      tint(new CylinderGeometry(0.24, 0.4, 2.4, 14), "#efe2d2", 11.05, 1.35, 0),
      tint(new CylinderGeometry(0.31, 0.35, 0.5, 14), "#d2483c", 11.05, 1.2, 0.02),
      tint(new CylinderGeometry(0.27, 0.29, 0.4, 14), "#d2483c", 11.05, 2.1, 0.02),
      tint(new CylinderGeometry(0.2, 0.2, 0.3, 12), "#ffe9a8", 11.05, 2.66, 0),
      tint(new SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#d2483c", 11.05, 2.8, 0),
    ].map(plain),
  );
}

/** Light of the lighthouse, bright at the lamp and gone at the end. */
function ray(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([0, 0, 0, -13, 1.5, 0, -13, -0.4, 0], 3));
  g.setAttribute("color", new Float32BufferAttribute([1, 0.9, 0.62, 0, 0, 0, 0, 0, 0], 3));
  return g;
}

function railing(): BufferGeometry {
  const parts = [
    tint(new BoxGeometry(24, 0.34, 1.5), "#9a6238", 0, RAIL - 0.17, 0),
    tint(new BoxGeometry(24, 0.07, 1.54), "#c08049", 0, RAIL - 0.02, 0),
    tint(new BoxGeometry(24, 3, 0.2), "#3b2a35", 0, RAIL - 1.8, -0.3),
  ];
  for (let i = -6; i <= 6; i++)
    parts.push(tint(new BoxGeometry(1.7, 3, 0.16), i % 2 ? "#5d3d36" : "#674438", i * 1.82, RAIL - 1.85, 0));
  return merge(parts);
}

/** A fish crate with slats. Its top is at the origin. */
function box(): BufferGeometry {
  const w = 2.1;
  return merge([
    tint(new BoxGeometry(w, 0.1, 1.5), "#d39a5b", 0, -0.05, 0),
    ...[0, 1, 2, 3, 4].map((i) =>
      tint(new BoxGeometry(w - 0.06, 0.42, 1.4), i % 2 ? "#a86d3e" : "#b97c48", 0, -0.36 - i * 0.5, 0),
    ),
    tint(new BoxGeometry(w - 0.2, 2.6, 1.2), "#402a2a", 0, -1.4, 0),
    ...[-1, 1].map((s) => tint(new BoxGeometry(0.16, 2.6, 0.12), "#d39a5b", s * (w / 2 - 0.16), -1.35, 0.72)),
  ]);
}
