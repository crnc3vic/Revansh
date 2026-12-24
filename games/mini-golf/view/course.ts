import { createRng, rand } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SRGBColorSpace,
  type Texture,
  TorusGeometry,
  Vector3,
} from "three";
import { type Disc, type Hole, type Point, RULER_WIDTH, sliderAt, spinnerAngle } from "../sim/holes.ts";
import { RULES } from "../sim/rules.ts";
import { MAT } from "./props.ts";
import { button, cord, flat, grow, merge, shapeOf, spool, tint, walk } from "./shapes.ts";

export interface Paint {
  felt: Texture;
  ruler: Texture;
  hole: Texture;
}

const UP = new Vector3(0, 1, 0);
const CREAM = "#f0e2c4";

/** One hole made of felt, with everything on it that moves. */
export class Course {
  readonly group = new Group();
  private readonly hole: Hole;
  private readonly spinners: Mesh[] = [];
  private readonly sliders: Mesh[] = [];
  private readonly buttons: { mesh: Mesh; r: number; kick: number }[] = [];
  private readonly flag = new Group();
  private readonly cloth: Mesh;
  private readonly gold = new Group();
  private readonly marks: { mesh: InstancedMesh; from: Point; along: Point; length: number; pace: number }[] = [];
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private goldSize = 1;

  constructor(hole: Hole, number: string, paint: Paint) {
    this.hole = hole;
    this.felt(paint);
    this.patches();
    this.obstacles(paint);
    this.cup(paint);
    this.cloth = this.pole(number);
    if (hole.gold) {
      const coin = new Mesh(
        merge([
          tint(new CylinderGeometry(0.78, 0.78, 0.22, 24), "#ffc93c"),
          tint(new TorusGeometry(0.72, 0.12, 8, 24).rotateX(Math.PI / 2).translate(0, 0.1, 0), "#fff0a8"),
          ...[-1, 1].map((k) =>
            tint(new CylinderGeometry(0.13, 0.13, 0.02, 10).translate(k * 0.24, 0.12, 0), "#8a5a10"),
          ),
        ]),
        new MeshPhongMaterial({ vertexColors: true, shininess: 120, specular: "#fff2b0", emissive: "#4a3000" }),
      );
      coin.castShadow = true;
      const ring = new Mesh(
        new RingGeometry(1.02, 1.2, 32).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color: "#ffd75e", transparent: true, opacity: 0.8 }),
      );
      ring.position.y = 0.05;
      this.gold.add(coin, ring);
      this.gold.position.set(hole.gold.x, 0, hole.gold.z);
      this.group.add(this.gold);
    }
  }

  /** A button that was hit jumps. */
  kick(x: number, z: number): void {
    this.hole.buttons.forEach((b, i) => {
      const it = this.buttons[i];
      if (it && b.x === x && b.z === z) it.kick = 1;
    });
  }

  update(time: number, clock: number, gold: boolean, dt: number): void {
    this.hole.spinners.forEach((s, i) => {
      (this.spinners[i] as Mesh).rotation.y = -spinnerAngle(s, time);
    });
    this.hole.sliders.forEach((s, i) => {
      const mesh = this.sliders[i] as Mesh;
      const { x, z } = sliderAt(s, time);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = z / s.r;
    });
    for (const b of this.buttons) {
      b.kick = Math.max(0, b.kick - dt * 4);
      const wide = b.r * (1 + Math.sin(b.kick * Math.PI) * 0.16);
      b.mesh.scale.set(wide, b.r * (1 - b.kick * 0.3), wide);
    }
    this.flag.rotation.z = -0.05 + Math.sin(clock * 1.3) * 0.02;
    const p = this.cloth.geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(clock * 6 - p.getX(i) * 2.4) * 0.16 * p.getX(i));
    p.needsUpdate = true;
    this.goldSize += ((gold ? 1 : 0) - this.goldSize) * Math.min(1, dt * 14);
    this.gold.visible = this.goldSize > 0.03;
    this.gold.scale.setScalar(Math.max(0.01, this.goldSize));
    const coin = this.gold.children[0];
    coin?.position.setY(0.5 + Math.sin(clock * 3) * 0.12);
    coin?.rotation.set(0.22, clock * 1.6, 0);
    for (const m of this.marks) {
      const angle = Math.atan2(m.along[1], m.along[0]);
      this.turn.setFromAxisAngle(UP, -angle);
      for (let i = 0; i < m.mesh.count; i++) {
        const t = (((i / m.mesh.count + (clock * m.pace) / m.length) % 1) + 1) % 1;
        this.at.set(m.from[0] + m.along[0] * t * m.length, 0.075, m.from[1] + m.along[1] * t * m.length);
        this.size.setScalar(Math.min(1, t * 7, (1 - t) * 7));
        m.mesh.setMatrixAt(i, this.matrix.compose(this.at, this.turn, this.size));
      }
      m.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private add(geometry: BufferGeometry, material: Mesh["material"], casts = false): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  private felt({ felt }: Paint): void {
    const { hole } = this;
    const edge = grow(hole.outline, 1.25);
    const pad = new ExtrudeGeometry(shapeOf(edge), { depth: -MAT, bevelEnabled: false }).rotateX(Math.PI / 2);
    // Extruded shapes look inside out after the turn, so both sides are drawn.
    this.add(pad, new MeshLambertMaterial({ color: hole.felt, map: felt, side: DoubleSide }), true);
    // The lane is a little lighter than the edge.
    const lane = this.add(
      withUv(flat(hole.outline)),
      new MeshLambertMaterial({ color: new Color(hole.felt).lerp(new Color("#ffffff"), 0.12), map: felt }),
    );
    lane.position.y = 0.012;
    const light = `#${new Color(hole.felt).lerp(new Color("#fff3da"), 0.62).getHexString()}`;
    const dark = `#${new Color(hole.felt).lerp(new Color("#fff3da"), 0.3).getHexString()}`;
    this.add(
      cord(grow(hole.outline, 0.4), 0.42, 0.3, light, dark),
      new MeshLambertMaterial({ vertexColors: true }),
      true,
    );
    // Blanket stitches around the edge.
    const spots = walk(grow(hole.outline, 1.02), 0.95);
    const stitches = new InstancedMesh(
      new BoxGeometry(0.13, 0.07, 0.62),
      new MeshLambertMaterial({ color: CREAM }),
      spots.length,
    );
    spots.forEach(({ x, z, angle }, i) => {
      stitches.setMatrixAt(i, this.matrix.makeRotationY(-angle).setPosition(x, 0.03, z));
    });
    this.group.add(stitches);
  }

  /** Everything that lies flat: tea, wool, creases, zips and pockets. */
  private patches(): void {
    const { hole } = this;
    if (hole.tea.length > 0) {
      const wide = hole.tea.filter((t) => t.r > 2);
      const layer = (tea: readonly Disc[], extra: number, y: number, color: string) => {
        if (tea.length === 0) return;
        const parts = tea.map((t) => new CircleGeometry(t.r + extra, 36).rotateX(-Math.PI / 2).translate(t.x, y, t.z));
        this.add(merge(parts), new MeshPhongMaterial({ color, shininess: 160, specular: "#7a5a3a" }));
      };
      layer(hole.tea, 0.28, 0.022, "#5b3115");
      layer(hole.tea, 0.06, 0.03, "#8f4f1f");
      layer(wide, -0.55, 0.038, "#a5622a");
      const shine = wide.map((t) =>
        new RingGeometry(t.r - 0.75, t.r - 0.55, 16, 1, 1.9, 0.9).rotateX(-Math.PI / 2).translate(t.x, 0.046, t.z),
      );
      if (shine.length > 0)
        this.add(merge(shine), new MeshBasicMaterial({ color: "#f3cf9a", transparent: true, opacity: 0.75 }));
    }
    if (hole.wool.length > 0) this.wool();
    for (const c of hole.creases) {
      const shade = new PlaneGeometry(c.width, c.depth, 1, 8).rotateX(-Math.PI / 2).translate(c.x, 0.02, c.z);
      const p = shade.getAttribute("position");
      const colors: number[] = [];
      for (let i = 0; i < p.count; i++) {
        const down = ((p.getZ(i) - c.z) / c.depth) * Math.sign(c.push[1]) + 0.5;
        const { r, g, b } = new Color(hole.felt).lerp(
          new Color(down < 0.5 ? "#fff0d8" : "#2a1a24"),
          Math.abs(down - 0.5) * 0.7,
        );
        colors.push(r, g, b);
      }
      shade.setAttribute("color", new Float32BufferAttribute(colors, 3));
      this.add(shade, new MeshLambertMaterial({ vertexColors: true }));
      const d = Math.hypot(...c.push);
      const along: Point = [c.push[0] / d, c.push[1] / d];
      for (let k = 0; k < 6; k++)
        this.mark(
          [c.x - c.width / 2 + (k + 0.5) * (c.width / 6), c.z - c.depth / 2 + 0.8],
          along,
          c.depth - 1.6,
          5,
          0.9,
          "#f7e6c6",
        );
    }
    for (const zip of hole.zips) this.zip(zip);
    for (const { from, to } of hole.pockets) this.pocket(from, to);
  }

  /** A row of small arrows that wander along a line. */
  private mark(from: Point, along: Point, length: number, count: number, pace: number, color: string): void {
    const chevron = flat([
      [-0.32, -0.5],
      [-0.02, -0.5],
      [0.38, 0],
      [-0.02, 0.5],
      [-0.32, 0.5],
      [0.08, 0],
    ]);
    const mesh = new InstancedMesh(chevron, new MeshBasicMaterial({ color, transparent: true, opacity: 0.72 }), count);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.marks.push({ mesh, from, along, length, pace });
  }

  private wool(): void {
    const rng = createRng(21);
    const tufts = this.hole.wool.flatMap((w) =>
      Array.from({ length: Math.round(w.r * w.r * 11) }, () => {
        const [a, d] = [rand(rng) * 6.3, Math.sqrt(rand(rng)) * (w.r - 0.15)];
        return { x: w.x + Math.cos(a) * d, z: w.z + Math.sin(a) * d, size: 0.35 + rand(rng) * 0.3 };
      }),
    );
    const mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshLambertMaterial(), tufts.length);
    tufts.forEach(({ x, z, size }, i) => {
      mesh.setMatrixAt(i, this.matrix.makeScale(size, size * 0.45, size).setPosition(x, 0.06, z));
      mesh.setColorAt(i, new Color("#efe6d6").multiplyScalar(0.82 + rand(rng) * 0.18));
    });
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private zip({ x, z, length, angle }: Hole["zips"][number]): void {
    const w = RULES.zipHalfWidth;
    const lane = new Group();
    lane.position.set(x, 0, z);
    lane.rotation.y = -angle;
    this.group.add(lane);
    const put = (geometry: BufferGeometry, material: Mesh["material"], y: number) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.y = y;
      mesh.receiveShadow = true;
      lane.add(mesh);
    };
    put(new PlaneGeometry(length, w * 2).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: "#2f2a3c" }), 0.022);
    for (const k of [-1, 1])
      put(
        new PlaneGeometry(length, 0.1).rotateX(-Math.PI / 2).translate(0, 0, k * (w - 0.25)),
        new MeshBasicMaterial({ color: CREAM }),
        0.03,
      );
    const teeth = new InstancedMesh(
      new BoxGeometry(0.2, 0.12, 0.42),
      new MeshPhongMaterial({ color: "#e0b65c", shininess: 90 }),
      Math.floor(length / 0.32),
    );
    for (let i = 0; i < teeth.count; i++)
      teeth.setMatrixAt(
        i,
        this.matrix.makeTranslation(-length / 2 + (i + 0.5) * 0.32, 0.04, i % 2 === 0 ? 0.14 : -0.14),
      );
    lane.add(teeth);
    const along: Point = [Math.cos(angle), Math.sin(angle)];
    for (const k of [-1, 1]) {
      const from: Point = [
        x - along[0] * (length / 2) - along[1] * k * 0.85,
        z - along[1] * (length / 2) + along[0] * k * 0.85,
      ];
      this.mark(from, along, length, 7, 6, "#ffd75e");
    }
  }

  private pocket(from: { x: number; z: number }, to: { x: number; z: number; angle: number }): void {
    const patch = (x: number, z: number, turn: number) => {
      const cloth: Point[] = [
        [-1.9, -1.75],
        [1.6, -1.75],
        [2.1, 0],
        [1.6, 1.75],
        [-1.9, 1.75],
      ];
      const parts = [
        tint(flat(cloth), "#33456b"),
        ...walk(cloth, 0.5).map((s) =>
          tint(
            flat([
              [-0.16, -0.05],
              [0.16, -0.05],
              [0.16, 0.05],
              [-0.16, 0.05],
            ])
              .rotateY(-s.angle)
              .translate(s.x * 0.9, 0.015, s.z * 0.88),
            "#f0b45a",
          ),
        ),
        tint(new CircleGeometry(RULES.pocketRadius, 28).rotateX(-Math.PI / 2).translate(0, 0.02, 0), "#0f1220"),
        tint(new TorusGeometry(RULES.pocketRadius, 0.12, 6, 28).rotateX(Math.PI / 2).translate(0, 0.04, 0), "#5f7bb5"),
      ];
      const mesh = this.add(
        merge(parts).rotateY(-turn).translate(x, 0.02, z),
        new MeshLambertMaterial({ vertexColors: true }),
      );
      mesh.receiveShadow = true;
    };
    patch(from.x, from.z, Math.PI / 2);
    patch(to.x, to.z, to.angle);
    const d = Math.hypot(to.x - from.x, to.z - from.z);
    const along: Point = [(to.x - from.x) / d, (to.z - from.z) / d];
    // Shows which way the pocket leads.
    this.mark([from.x + along[0] * 1.9, from.z + along[1] * 1.9], along, d - 3.8, 7, 2.4, "#f0b45a");
  }

  private obstacles({ ruler }: Paint): void {
    const { hole } = this;
    const wood = () => new MeshLambertMaterial({ map: ruler });
    for (const r of hole.rulers) {
      const mesh = this.add(new BoxGeometry(r.length, 0.75, RULER_WIDTH), wood(), true);
      mesh.position.set(r.x, 0.37, r.z);
      mesh.rotation.y = -r.angle;
    }
    for (const s of hole.spinners) {
      const w = RULES.spinnerHalfWidth;
      const mesh = this.add(new BoxGeometry((s.half + w) * 2, 0.55, w * 2), wood(), true);
      mesh.position.set(s.x, 0.55, s.z);
      const head = this.add(
        merge([
          tint(new CylinderGeometry(0.75, 0.75, 0.16, 24).translate(0, 0.9, 0), "#d9a441"),
          tint(new CylinderGeometry(0.34, 0.5, 0.35, 20).translate(0, 1.1, 0), "#f6d683"),
        ]),
        new MeshPhongMaterial({ vertexColors: true, shininess: 90 }),
      );
      head.position.set(s.x, 0, s.z);
      this.spinners.push(mesh);
      // The ring shows how far the ruler reaches.
      const reach = this.add(
        new RingGeometry(s.half + w - 0.06, s.half + w + 0.06, 64).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.35 }),
      );
      reach.position.set(s.x, 0.03, s.z);
    }
    hole.sliders.forEach((s, i) => {
      const [dx, dz] = [s.to[0] - s.from[0], s.to[1] - s.from[1]];
      const rail = this.add(
        new BoxGeometry(Math.hypot(dx, dz), 0.05, 0.14).rotateY(-Math.atan2(dz, dx)),
        new MeshBasicMaterial({ color: CREAM }),
      );
      rail.position.set(s.from[0] + dx / 2, 0.03, s.from[1] + dz / 2);
      this.sliders.push(
        this.add(
          spool(i % 2 === 0 ? "#a24d5e" : "#3f7480", 1.3).scale(s.r, 1.2, s.r),
          new MeshLambertMaterial({ vertexColors: true }),
          true,
        ),
      );
    });
    const sewn = hole.buttons.length > 0 ? button("#d9c7a3", "#fff3da", "#93506a") : null;
    for (const b of hole.buttons) {
      const mesh = this.add(sewn as BufferGeometry, new MeshPhongMaterial({ vertexColors: true, shininess: 60 }), true);
      mesh.position.set(b.x, 0, b.z);
      this.buttons.push({ mesh, r: b.r, kick: 0 });
    }
  }

  private cup({ hole }: Paint): void {
    const { x, z } = this.hole.cup;
    const inner = RULES.cup + 0.12;
    const dark = this.add(new CircleGeometry(inner, 36).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: hole }));
    dark.position.set(x, 0.05, z);
    const eyelet = this.add(
      new TorusGeometry(inner + 0.1, 0.17, 10, 40).rotateX(Math.PI / 2),
      new MeshPhongMaterial({ color: "#f2f0ea", shininess: 130, specular: "#ffffff" }),
    );
    eyelet.position.set(x, 0.07, z);
  }

  /** A long pin with a cloth flag, stuck behind the cup so that it never hides a ball. */
  private pole(number: string): Mesh {
    const { x, z } = this.hole.cup;
    this.flag.position.set(x + 0.3, 0, z - RULES.cup - 0.5);
    const pole = new Mesh(new CylinderGeometry(0.075, 0.075, 5.2, 8), new MeshPhongMaterial({ color: "#e6e9ea" }));
    pole.position.y = 2.6;
    pole.castShadow = true;
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 128;
    const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
    pen.fillStyle = "#fff3da";
    pen.fillRect(0, 0, 192, 128);
    pen.fillStyle = "#93304a";
    pen.fillRect(0, 0, 192, 12);
    pen.fillRect(0, 116, 192, 12);
    pen.font = "900 92px 'Archivo Variable', sans-serif";
    pen.textAlign = "center";
    pen.fillText(number, 96, 97);
    const picture = new CanvasTexture(canvas);
    picture.colorSpace = SRGBColorSpace;
    const geometry = new PlaneGeometry(2.7, 1.8, 8, 1).translate(1.35, 0, 0);
    const cloth = new Mesh(geometry, new MeshBasicMaterial({ map: picture, side: DoubleSide }));
    cloth.position.y = 4.3;
    this.flag.add(pole, cloth);
    this.group.add(this.flag);
    return cloth;
  }
}

/** Texture coordinates from the place on the table, so that the felt has one grain everywhere. */
function withUv(geometry: BufferGeometry): BufferGeometry {
  const p = geometry.getAttribute("position");
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i), p.getZ(i));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return geometry;
}
