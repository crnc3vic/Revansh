import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type Texture,
  type WebGLRenderer,
} from "three";
import { merge, tint } from "./head.ts";

const BULBS = 23;
const LAMP = new Color("#ffcf7d");

/** The room: velvet, a counter with footlights, and one spotlight. One unit is about 100 pixels at the heads. */
export class Club {
  readonly group = new Group();
  readonly environment: Texture;
  private readonly bulbs: InstancedMesh;
  private readonly beam: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly glow = new Color();
  private time = 0;
  /** 0 to 1: how lively the footlights run. */
  excitement = 0;
  /** Where the spotlight stands, or null when it is off. */
  spot: number | null = null;

  constructor(renderer: WebGLRenderer) {
    this.environment = reflections(renderer);
    const velvet = new Mesh(
      curtain(27, 15, 150, 0.42, "#6e1f2e", "#26080f"),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    );
    velvet.position.set(0, 1.5, -5.5);
    const valance = new Mesh(swags(25, 7), new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: 2 }));
    valance.position.set(0, 6.3, -4.4);
    const wood = new Color("#4a2016");
    const brass = new Color("#d29b45");
    const counter = new Mesh(
      merge([
        tint(new BoxGeometry(24, 3, 1.6), wood, 0, -1.75, 0),
        tint(new BoxGeometry(24.2, 0.16, 2), new Color("#6b3322"), 0, -0.2, 0),
        tint(new CylinderGeometry(0.06, 0.06, 24, 10).rotateZ(Math.PI / 2), brass, 0, -0.36, 1.02),
      ]),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1 }),
    );
    counter.position.set(0, -3.55, 1.6);
    counter.receiveShadow = true;

    this.bulbs = new InstancedMesh(new SphereGeometry(0.085, 10, 8), new MeshBasicMaterial(), BULBS);
    const at = new Matrix4();
    for (let i = 0; i < BULBS; i++) {
      at.makeTranslation((i - (BULBS - 1) / 2) * 0.86, -3.63, 2.68);
      this.bulbs.setMatrixAt(i, at);
      this.bulbs.setColorAt(i, LAMP);
    }

    this.beam = new Mesh(
      beam(),
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.beam.position.set(0, 0, -1.6);
    this.group.add(velvet, valance, counter, this.bulbs, this.beam);
  }

  update(dt: number, still: boolean): void {
    this.time += dt;
    const { material } = this.beam;
    material.opacity += ((this.spot === null ? 0 : 0.5) - material.opacity) * Math.min(1, dt * 8);
    if (this.spot !== null) this.beam.position.x = this.spot;
    for (let i = 0; i < BULBS; i++) {
      // A slow wave of light. Never a flash.
      const wave = still ? 0.6 : 0.5 + 0.5 * Math.sin(this.time * (1 + this.excitement * 4) - i * 0.7);
      this.bulbs.setColorAt(i, this.glow.copy(LAMP).multiplyScalar(0.55 + wave * (0.25 + this.excitement * 0.4)));
    }
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.environment.dispose();
    this.bulbs.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}

/** A few soft lamps in a dark room, for the shine on the lacquer. */
function reflections(renderer: WebGLRenderer): Texture {
  const room = new Scene();
  const box = new BoxGeometry(1, 1, 1);
  const wall = new MeshBasicMaterial({ color: "#2a1016", side: BackSide });
  const walls = new Mesh(box, wall);
  walls.scale.setScalar(20);
  room.add(walls);
  const paints = [wall];
  for (const [x, y, z, w, h, color, power] of [
    [-5, 6, 6, 4, 2.5, "#fff3dd", 9],
    [6, 4, 5, 1.5, 4, "#ffd2b8", 4],
    [0, -5, 7, 9, 0.6, "#ffdca8", 3],
  ] as const) {
    const paint = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) });
    const lamp = new Mesh(box, paint);
    lamp.position.set(x, y, z);
    lamp.scale.set(w, h, 0.2);
    room.add(lamp);
    paints.push(paint);
  }
  const maker = new PMREMGenerator(renderer);
  const { texture } = maker.fromScene(room, 0.03);
  maker.dispose();
  box.dispose();
  for (const paint of paints) paint.dispose();
  return texture;
}

/** Velvet in folds. The dark between the folds is painted, which costs nothing. */
function curtain(width: number, height: number, folds: number, depth: number, light: string, dark: string) {
  const plane = new PlaneGeometry(width, height, folds * 2, 1);
  const p = plane.getAttribute("position");
  const bright = new Color(light);
  const deep = new Color(dark);
  const c = new Color();
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const wave = Math.sin(x * 4.1 + Math.sin(x * 0.9) * 1.4) * 0.5 + 0.5;
    p.setZ(i, wave * depth);
    c.copy(deep).lerp(bright, wave ** 1.4);
    // Darker towards the top and the sides, so that the middle draws the eye.
    c.multiplyScalar((p.getY(i) > 0 ? 0.55 : 1.05) * (1 - (Math.abs(x) / width) ** 2 * 1.8));
    colors.push(c.r, c.g, c.b);
  }
  plane.setAttribute("color", new Float32BufferAttribute(colors, 3));
  plane.computeVertexNormals();
  return plane;
}

/** A row of hanging arcs with a brass edge. */
function swags(width: number, count: number): BufferGeometry {
  const steps = 24;
  const each = width / count;
  const positions: number[] = [];
  const colors: number[] = [];
  const cloth = new Color("#8f2a38");
  const shade = new Color("#4a121d");
  const gold = new Color("#d9a24a");
  const push = (x: number, y: number, z: number, c: Color) => {
    positions.push(x, y, z);
    colors.push(c.r, c.g, c.b);
  };
  for (let s = 0; s < count; s++) {
    const left = -width / 2 + s * each;
    for (let i = 0; i < steps; i++) {
      const x = [i / steps, (i + 1) / steps].map((t) => left + t * each) as [number, number];
      const drop = [i / steps, (i + 1) / steps].map((t) => -0.75 - Math.sin(t * Math.PI) * 0.85) as [number, number];
      const rows: [number, number, Color, Color][] = [
        [0, 0.55, shade, cloth],
        [0.55, 0.92, cloth, shade],
        [0.92, 1, gold, gold],
      ];
      for (const [from, to, top, bottom] of rows) {
        const y = (k: 0 | 1, t: number) => drop[k] * t;
        push(x[0], y(0, from), 0, top);
        push(x[0], y(0, to), 0, bottom);
        push(x[1], y(1, to), 0, bottom);
        push(x[0], y(0, from), 0, top);
        push(x[1], y(1, to), 0, bottom);
        push(x[1], y(1, from), 0, top);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** A cone of light, bright in the middle and gone at the edges. */
function beam(): BufferGeometry {
  const g = new BufferGeometry();
  const light = new Color("#ffdf9e");
  const positions: number[] = [];
  const colors: number[] = [];
  const push = (x: number, y: number, a: number) => {
    positions.push(x, y, 0);
    colors.push(light.r * a, light.g * a, light.b * a);
  };
  for (const side of [-1, 1]) {
    push(0, 7, 0.9);
    push(0, -3.7, 0.1);
    push(side * 1.9, -3.7, 0);
    push(0, 7, 0.9);
    push(side * 1.9, -3.7, 0);
    push(side * 0.35, 7, 0);
  }
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  // The left half is wound the other way round.
  const p = g.getAttribute("position");
  for (const attribute of [p, g.getAttribute("color")])
    for (const base of [0, 3]) {
      const b = [attribute.getX(base + 1), attribute.getY(base + 1), attribute.getZ(base + 1)] as const;
      attribute.setXYZ(base + 1, attribute.getX(base + 2), attribute.getY(base + 2), attribute.getZ(base + 2));
      attribute.setXYZ(base + 2, ...b);
    }
  return g;
}
