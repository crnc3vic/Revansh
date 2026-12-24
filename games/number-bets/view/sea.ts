import { damp } from "@gamerr/kit";
import {
  AdditiveBlending,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Quaternion,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

/** One unit is one pixel of the stage. The middle of the screen is 0, 0, and y goes up. */
export const px = (x: number, y: number): [number, number] => [x - 960, 540 - y];

/** Where the water begins, in pixels from the top. */
export const SURFACE = 236;
/** Middle of the lane in which the submarine dives. */
export const LANE = 196;
const FISH = 16;
const BUBBLES = 44;
const LEDGES = 9;

const noise = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The sea with its ledges, one for each field, and the submarine. */
export class Sea {
  readonly scene = new Scene();
  readonly submarine = new Group();
  private readonly ledges: Mesh[] = [];
  private readonly propeller = new Group();
  private readonly wave: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly beam: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly shafts: Mesh[] = [];
  private readonly fish: InstancedMesh;
  private readonly bubbles: InstancedMesh;
  private readonly bubble = Array.from({ length: BUBBLES }, () => ({ x: 0, y: 0, r: 0, v: 0 }));
  private next = 0;
  private wait = 0;
  private time = 0;
  /** Pixels a second, for the propeller and the bubbles. */
  private speed = 0;
  private y = SURFACE;
  /** Where the submarine should be, in pixels from the top. */
  target = SURFACE;
  /** 0 to 1: how much the lamp lights. */
  lamp = 0;

  constructor() {
    const { scene } = this;
    scene.add(new HemisphereLight("#dffcff", "#1d4a63", 1.9));
    const sun = new DirectionalLight("#fff1d6", 2.4);
    sun.position.set(-500, 800, 700);
    scene.add(sun, this.water());

    this.wave = new Mesh(
      new PlaneGeometry(1960, 26, 80, 1),
      new MeshBasicMaterial({ color: "#d9fff4", transparent: true, opacity: 0.9 }),
    );
    this.wave.position.set(...px(960, SURFACE), -300);
    scene.add(this.wave);

    for (let i = 0; i < 5; i++) {
      const shape = new BufferGeometry();
      const w = 60 + noise(i) * 90;
      shape.setAttribute(
        "position",
        new Float32BufferAttribute([0, 0, 0, w, 0, 0, -260, -780, 0, w - 130, -780, 0], 3),
      );
      shape.setAttribute("color", new Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
      shape.setIndex([0, 2, 1, 1, 2, 3]);
      const shaft = new Mesh(
        shape,
        new MeshBasicMaterial({
          color: "#2f8f93",
          vertexColors: true,
          transparent: true,
          opacity: 0.5,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      shaft.position.set(...px(300 + i * 380, SURFACE), -280);
      this.shafts.push(shaft);
      scene.add(shaft);
    }

    this.ground();
    const rock = ledge();
    const stone = new MeshPhongMaterial({ color: "#3d7f86", flatShading: true, shininess: 4 });
    for (let i = 0; i < LEDGES; i++) {
      const mesh = new Mesh(rock, stone);
      mesh.visible = false;
      mesh.position.z = -60;
      this.ledges.push(mesh);
      scene.add(mesh);
    }

    this.fish = new InstancedMesh(fishShape(), new MeshPhongMaterial({ color: "#ffffff", shininess: 60 }), FISH);
    const colors = ["#ff9d5c", "#ffd166", "#8fe3d9", "#ff7f9a"];
    for (let i = 0; i < FISH; i++) this.fish.setColorAt(i, new Color(colors[i % colors.length] as string));
    this.fish.frustumCulled = false;
    this.bubbles = new InstancedMesh(
      new SphereGeometry(1, 10, 8),
      new MeshPhongMaterial({ color: "#c9fff7", transparent: true, opacity: 0.5, shininess: 120 }),
      BUBBLES,
    );
    this.bubbles.frustumCulled = false;
    scene.add(this.fish, this.bubbles);

    this.beam = this.build();
    scene.add(this.submarine);
  }

  /** Puts a ledge under each field. `rows` holds their lower edges, in pixels from the top. */
  shelves(rows: readonly number[]): void {
    this.ledges.forEach((mesh, i) => {
      const y = rows[i];
      mesh.visible = y !== undefined;
      if (y === undefined) return;
      mesh.position.set(...px(1222, y + 4), -60);
      mesh.scale.set(i % 2 ? -1 : 1, 1, 1);
    });
  }

  /** At once, when a new question begins. */
  surface(): void {
    this.target = SURFACE + 34;
  }

  get depth(): number {
    return this.y;
  }

  update(dt: number, calm: boolean): void {
    this.time += dt;
    const t = this.time;
    const before = this.y;
    this.y += (this.target - this.y) * damp(3.2, dt);
    this.speed += ((dt > 0 ? (this.y - before) / dt : 0) - this.speed) * damp(8, dt);
    const sway = calm ? 0 : 1;
    this.submarine.position.set(...px(LANE + Math.sin(t * 0.7) * 5 * sway, this.y + Math.sin(t * 1.3) * 5 * sway), 60);
    this.submarine.rotation.z = -Math.max(-0.2, Math.min(0.34, this.speed / 900));
    this.submarine.rotation.y = 0.32 + Math.sin(t * 0.5) * 0.12 * sway;
    this.propeller.rotation.x += dt * (3 + Math.abs(this.speed) * 0.08);
    this.beam.material.opacity += (this.lamp * 0.55 - this.beam.material.opacity) * damp(6, dt);

    const edge = this.wave.geometry.getAttribute("position");
    for (let i = 0; i <= 80; i++) {
      const lift = Math.sin(i * 0.42 + t * 1.6) * 5 + Math.sin(i * 0.19 - t) * 5;
      edge.setY(i, 5 + lift);
      edge.setY(i + 81, -5 + lift * 0.7);
    }
    edge.needsUpdate = true;
    this.shafts.forEach((shaft, i) => {
      (shaft as Mesh<BufferGeometry, MeshBasicMaterial>).material.opacity = 0.42 + Math.sin(t * 0.4 + i * 2) * 0.16;
    });
    this.swim(t);
    this.rise(dt);
  }

  dispose(): void {
    const seen = new Set<Material>();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      seen.add(o.material);
      if (o instanceof InstancedMesh) o.dispose();
    });
    for (const material of seen) material.dispose();
  }

  private water(): Mesh {
    // Evening sky, then the sea from turquoise to ink.
    const stops: [number, string][] = [
      [0, "#ff9e6d"],
      [SURFACE - 60, "#ffd9a0"],
      [SURFACE, "#ffe9c4"],
      [SURFACE + 1, "#2bb3ac"],
      [430, "#14808f"],
      [700, "#0c4c6b"],
      [1080, "#071f3b"],
    ];
    const shape = new BufferGeometry();
    const at: number[] = [];
    const colors: number[] = [];
    const index: number[] = [];
    stops.forEach(([y, color], i) => {
      const { r, g, b } = new Color(color);
      for (const x of [0, 1920]) {
        at.push(...px(x, y), 0);
        colors.push(r, g, b);
      }
      if (i > 0) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    shape.setAttribute("position", new Float32BufferAttribute(at, 3));
    shape.setAttribute("color", new Float32BufferAttribute(colors, 3));
    shape.setIndex(index);
    const mesh = new Mesh(shape, new MeshBasicMaterial({ vertexColors: true }));
    mesh.position.z = -400;
    return mesh;
  }

  private ground(): void {
    const sand = new MeshPhongMaterial({ color: "#c9a46a", flatShading: true, shininess: 2 });
    const bed = new Mesh(new PlaneGeometry(2000, 220, 36, 3), sand);
    const at = bed.geometry.getAttribute("position");
    for (let i = 0; i < at.count; i++) {
      at.setZ(i, noise(i) * 26);
      if (i < 37) at.setY(i, at.getY(i) + Math.sin(i * 0.5) * 16 + noise(i + 9) * 12);
    }
    bed.geometry.computeVertexNormals();
    bed.position.set(...px(960, 1016), -200);
    this.scene.add(bed);
    const lumps = new InstancedMesh(new DodecahedronGeometry(1), new MeshPhongMaterial({ flatShading: true }), 26);
    const m = new Matrix4();
    const turn = new Quaternion();
    const colors = ["#e4687a", "#f2a65a", "#8c6bb1", "#3f8f7f"];
    for (let i = 0; i < 26; i++) {
      const size = 16 + noise(i + 3) * 34;
      turn.setFromAxisAngle(new Vector3(noise(i), 1, noise(i + 7)).normalize(), i);
      m.compose(
        new Vector3(...px(i * 78 - 10 + noise(i) * 40, 918 + noise(i + 60) * 26), -150),
        turn,
        new Vector3(size, size * (0.7 + noise(i + 1)), size),
      );
      lumps.setMatrixAt(i, m);
      lumps.setColorAt(i, new Color(colors[i % 4] as string));
    }
    this.scene.add(lumps);
  }

  /** A small round research submarine, painted like a buoy. Its nose points right, to the ledges. */
  private build(): Mesh<BufferGeometry, MeshBasicMaterial> {
    const paint = (color: string, shininess = 70) => new MeshPhongMaterial({ color, shininess });
    const red = paint("#e8483f");
    const cream = paint("#fff0d2");
    const brass = paint("#e0a83f", 120);
    const dark = paint("#123247", 160);
    const add = (mesh: Mesh, x: number, y: number, z: number, parent: Group = this.submarine) => {
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    add(new Mesh(new CapsuleGeometry(44, 62, 10, 28), red), 0, 0, 0).rotation.z = Math.PI / 2;
    add(new Mesh(new CylinderGeometry(45.5, 45.5, 26, 32), cream), -2, 0, 0).rotation.z = Math.PI / 2;
    add(new Mesh(new CylinderGeometry(20, 26, 34, 24), red), -4, 52, 0);
    add(new Mesh(new CylinderGeometry(22, 22, 7, 24), brass), -4, 71, 0);
    add(new Mesh(new CylinderGeometry(3.5, 3.5, 40, 10), brass), -10, 90, 0);
    add(new Mesh(new CylinderGeometry(4.5, 4.5, 20, 10), brass), -2, 110, 0).rotation.z = Math.PI / 2;
    for (const x of [-34, 30]) {
      add(new Mesh(new CircleGeometry(12, 24), dark), x, 5, 45);
      add(new Mesh(new TorusGeometry(13, 3.6, 10, 26), brass), x, 5, 44);
    }
    add(new Mesh(new SphereGeometry(27, 24, 18), dark), 56, 2, 0);
    add(new Mesh(new TorusGeometry(28, 5, 12, 30), brass), 58, 2, 0).rotation.y = Math.PI / 2;
    for (const side of [-1, 1]) {
      const fin = add(new Mesh(new ConeGeometry(22, 40, 4), brass), -66, side * 30, 0);
      fin.rotation.z = side > 0 ? 0.6 : Math.PI - 0.6;
      fin.scale.z = 0.25;
    }
    for (let i = 0; i < 3; i++) {
      const arm = new Group();
      const blade = add(new Mesh(new SphereGeometry(10, 12, 8), brass), 0, 15, 0, arm);
      blade.scale.set(0.3, 1.5, 0.8);
      arm.rotation.x = (i / 3) * Math.PI * 2;
      this.propeller.add(arm);
    }
    this.propeller.position.x = -84;
    this.submarine.add(this.propeller);

    const light = new BufferGeometry();
    light.setAttribute("position", new Float32BufferAttribute([0, 8, 0, 0, -8, 0, 430, 74, 0, 430, -74, 0], 3));
    light.setAttribute("color", new Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
    light.setIndex([0, 1, 2, 2, 1, 3]);
    const beam = new Mesh(
      light,
      new MeshBasicMaterial({
        color: "#fff0b0",
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    beam.position.x = 84;
    this.submarine.add(beam);
    this.submarine.scale.setScalar(0.72);
    return beam;
  }

  private swim(t: number): void {
    const m = new Matrix4();
    const turn = new Quaternion();
    const up = new Vector3(0, 1, 0);
    for (let i = 0; i < FISH; i++) {
      const right = i % 3 !== 0;
      const way = (noise(i) * 2300 + t * (22 + noise(i + 5) * 34)) % 2300;
      const x = right ? way - 190 : 2110 - way;
      const y = 300 + noise(i + 20) * 560 + Math.sin(t * 0.8 + i) * 12;
      const size = 0.6 + noise(i + 30) * 0.7;
      turn.setFromAxisAngle(up, (right ? 0 : Math.PI) + Math.sin(t * 6 + i) * 0.25);
      m.compose(new Vector3(...px(x, y), -230), turn, new Vector3(size, size, size));
      this.fish.setMatrixAt(i, m);
    }
    this.fish.instanceMatrix.needsUpdate = true;
  }

  private rise(dt: number): void {
    this.wait -= dt * (1 + Math.abs(this.speed) * 0.05);
    if (this.wait <= 0 && this.y > SURFACE + 30) {
      this.wait = 0.35;
      const b = this.bubble[this.next++ % BUBBLES] as { x: number; y: number; r: number; v: number };
      Object.assign(b, { x: LANE - 60 + Math.random() * 60, y: this.y - 20, r: 3 + Math.random() * 8 });
      b.v = 60 + Math.random() * 70;
    }
    const m = new Matrix4();
    this.bubble.forEach((b, i) => {
      b.y -= b.v * dt;
      b.x += Math.sin(this.time * 3 + i) * 14 * dt;
      const size = b.y > SURFACE + 4 ? b.r : 0;
      m.makeScale(size, size, size).setPosition(...px(b.x, b.y), 20);
      this.bubbles.setMatrixAt(i, m);
    });
    this.bubbles.instanceMatrix.needsUpdate = true;
  }
}

/** A rough stone shelf, thick at the right where it leaves the rock. */
function ledge(): BufferGeometry {
  const shape = new PlaneGeometry(1264, 34, 44, 2);
  const at = shape.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const row = Math.floor(i / 45);
    const x = at.getX(i);
    const end = Math.min(1, (632 - Math.abs(x)) / 60);
    if (row === 0) at.setY(i, 8 * end);
    if (row === 1) at.setY(i, -4 - noise(i) * 5);
    if (row === 2) at.setY(i, -10 - (noise(i) * 16 + 4) * end);
    at.setZ(i, row === 1 ? 26 + noise(i + 3) * 10 : noise(i) * 5);
  }
  shape.computeVertexNormals();
  return shape;
}

/** Body and tail in one shape. It looks right. */
function fishShape(): BufferGeometry {
  const body = new SphereGeometry(20, 12, 8).toNonIndexed();
  body.scale(1, 0.6, 0.35);
  const tail = new ConeGeometry(11, 18, 4).toNonIndexed();
  tail.scale(1, 1, 0.3);
  tail.rotateZ(-Math.PI / 2);
  tail.translate(-24, 0, 0);
  const shape = new BufferGeometry();
  for (const name of ["position", "normal"]) {
    const all = [body, tail].flatMap((g) => [...g.getAttribute(name).array]);
    shape.setAttribute(name, new Float32BufferAttribute(all, 3));
  }
  body.dispose();
  tail.dispose();
  return shape;
}
