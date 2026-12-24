import { clamp, damp, TAU } from "@gamerr/kit";
import {
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  TorusGeometry,
  type Vector3,
} from "three";
import { RULES } from "../sim/rules.ts";
import { skyOf } from "../sky.ts";
import { board, merge, paper, texture, tint } from "./shapes.ts";

const OUTER = 3.92;
const INNER = 2.72;
const DOTS = 2.5;
const BEAT = 2.26;
const STEPS = 96;
const DARK = new Color("#5d5668");
const BRIGHT = new Color("#ffffff");
const PEG = new Color("#e9b44c");
const HOLE = new Color("#3b3040");

/** The big clock. Every hour is a tile with its sky, and the tiles in reach stand out. */
export class Dial {
  readonly group = new Group();
  private readonly tiles: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
  private readonly hand = new Group();
  private readonly ring: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly pegs: InstancedMesh;
  private readonly copies: number;
  private turn = 0;
  private speed = 0;
  private shake = 0;

  constructor(copies: number, shadows: boolean) {
    this.copies = copies;
    const brass = new MeshStandardMaterial({ color: "#c98f35", roughness: 0.32, metalness: 0.75 });
    const plate = new Mesh(
      new CylinderGeometry(4.02, 4.02, 0.2, 72).rotateX(Math.PI / 2),
      new MeshStandardMaterial({ color: "#f3e6c8", roughness: 0.6 }),
    );
    plate.position.z = -0.12;
    const bezel = new Mesh(new TorusGeometry(4.06, 0.15, 14, 96), brass);
    const inner = new Mesh(new TorusGeometry(2.05, 0.04, 8, 72), brass);
    const wood = new Mesh(
      merge([
        tint(new CylinderGeometry(4.34, 4.44, 0.5, 72).rotateX(Math.PI / 2), "#4b2617", 0, 0, -0.35),
        ...leaves(),
      ]),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    );
    const face = hours();
    for (let hour = 1; hour <= RULES.hours; hour++) {
      const tile = new Mesh(tileShape(hour), new MeshStandardMaterial({ map: face, roughness: 0.5 }));
      tile.receiveShadow = shadows;
      this.tiles.push(tile);
    }
    this.pegs = new InstancedMesh(new CircleGeometry(0.066, 14), new MeshBasicMaterial(), RULES.hours * copies);
    const at = new Matrix4();
    for (let i = 0; i < RULES.hours * copies; i++) {
      const hour = Math.floor(i / copies) + 1;
      const a = angle(hour) - ((i % copies) - (copies - 1) / 2) * (copies > 4 ? 0.066 : 0.076);
      at.makeTranslation(Math.cos(a) * DOTS, Math.sin(a) * DOTS, 0.03);
      this.pegs.setMatrixAt(i, at);
      this.pegs.setColorAt(i, PEG);
    }
    this.ring = new Mesh(
      new RingGeometry(BEAT - 0.07, BEAT + 0.07, STEPS, 1, Math.PI / 2, TAU),
      new MeshBasicMaterial({ color: "#1b1626" }),
    );
    this.ring.position.z = 0.03;
    // Seen from behind, the ring runs clockwise.
    this.ring.scale.x = -1;
    this.ring.material.side = 2;

    const steel = new MeshStandardMaterial({ color: "#241c2e", roughness: 0.4, metalness: 0.3 });
    const pointer = new Mesh(
      board(
        [
          [-0.13, -0.6],
          [-0.1, 1.72],
          [-0.3, 1.98],
          [-0.12, 2.14],
          [0, 2.74],
          [0.12, 2.14],
          [0.3, 1.98],
          [0.1, 1.72],
          [0.13, -0.6],
        ],
        0.06,
      ),
      steel,
    );
    pointer.castShadow = shadows;
    const hub = new Mesh(new CylinderGeometry(0.34, 0.4, 0.2, 28).rotateX(Math.PI / 2), brass);
    this.hand.add(pointer, hub);
    this.hand.position.z = 0.24;
    this.group.add(wood, plate, bezel, inner, ...this.tiles, this.pegs, this.ring, this.hand);
  }

  /** Puts the hand on an hour without moving there. */
  jump(hour: number): void {
    this.turn = angle(hour) - Math.PI / 2;
    this.speed = 0;
  }

  bump(power: number): void {
    this.shake = Math.max(this.shake, power);
  }

  update(hour: number, beat: number, active: boolean, standing: boolean, dt: number, still: boolean): void {
    // The hand always goes clockwise, and swings a little past its hour.
    const target = angle(hour) - Math.PI / 2;
    let way = (((this.turn - target) % TAU) + TAU) % TAU;
    if (way > TAU * 0.8) way -= TAU;
    const small = Math.min(dt, 1 / 30);
    for (let left = Math.min(dt, 0.2); left > 0; left -= small) {
      this.speed += (-way * 260 - this.speed * 21) * small;
      this.turn += this.speed * small;
      way += this.speed * small;
      if (small <= 0) break;
    }
    this.shake *= 1 - damp(7, dt);
    this.hand.rotation.z = this.turn;
    this.group.position.z = still ? 0 : -this.shake * 0.25;
    this.tiles.forEach((tile, i) => {
      const ahead = (i + 1 - hour + RULES.hours) % RULES.hours;
      const lit = !active || (standing ? ahead === 0 : ahead <= RULES.reach);
      tile.material.color.lerp(lit ? BRIGHT : DARK, damp(14, dt));
      tile.position.z += ((lit && active ? 0.2 : 0.02) - tile.position.z) * damp(14, dt);
    });
    this.ring.visible = active;
    this.ring.geometry.setDrawRange(0, Math.ceil(clamp(beat, 0, 1) * STEPS) * 6);
    this.ring.material.color.set(standing ? "#d22f2f" : "#1b1626");
    this.ring.scale.set(standing ? -1.02 : -1, standing ? 1.02 : 1, 1);
  }

  /** One hole for every card of an hour that is gone. */
  count(gone: readonly number[]): void {
    for (let i = 0; i < RULES.hours * this.copies; i++) {
      const hour = Math.floor(i / this.copies) + 1;
      this.pegs.setColorAt(i, i % this.copies < (gone[hour] ?? 0) ? HOLE : PEG);
    }
    if (this.pegs.instanceColor) this.pegs.instanceColor.needsUpdate = true;
  }

  peg(hour: number, out: Vector3): Vector3 {
    const a = angle(hour);
    return out.set(Math.cos(a) * DOTS, Math.sin(a) * DOTS, 0.1).add(this.group.position);
  }
}

const angle = (hour: number) => Math.PI / 2 - (hour / RULES.hours) * TAU;

/** A thick piece of the ring. Its picture comes from the painted dial. */
function tileShape(hour: number): BufferGeometry {
  const steps = 8;
  const gap = 0.012;
  const from = angle(hour) - Math.PI / RULES.hours + gap;
  const to = angle(hour) + Math.PI / RULES.hours - gap;
  const positions: number[] = [];
  const uvs: number[] = [];
  const point = (r: number, a: number, z: number) => {
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    positions.push(x, y, z);
    uvs.push(0.5 + x / OUTER / 2, 0.5 + y / OUTER / 2);
  };
  const quad = (p: [number, number, number][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) point(...(p[i] as [number, number, number]));
  };
  for (let i = 0; i < steps; i++) {
    const a = from + ((to - from) * i) / steps;
    const b = from + ((to - from) * (i + 1)) / steps;
    quad([
      [INNER, a, 0],
      [OUTER, a, 0],
      [OUTER, b, 0],
      [INNER, b, 0],
    ]);
    quad([
      [INNER, a, -0.2],
      [INNER, a, 0],
      [INNER, b, 0],
      [INNER, b, -0.2],
    ]);
    quad([
      [OUTER, a, 0],
      [OUTER, a, -0.2],
      [OUTER, b, -0.2],
      [OUTER, b, 0],
    ]);
  }
  quad([
    [INNER, from, -0.2],
    [OUTER, from, -0.2],
    [OUTER, from, 0],
    [INNER, from, 0],
  ]);
  quad([
    [INNER, to, 0],
    [OUTER, to, 0],
    [OUTER, to, -0.2],
    [INNER, to, -0.2],
  ]);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

function hours() {
  const size = 1024;
  const half = size / 2;
  const [el, pen] = paper(size, size);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  for (let hour = 1; hour <= RULES.hours; hour++) {
    const a = -angle(hour);
    const { top, low } = skyOf(hour);
    const paint = pen.createRadialGradient(half, half, (INNER / OUTER) * half, half, half, half);
    paint.addColorStop(0, low);
    paint.addColorStop(1, top);
    pen.fillStyle = paint;
    pen.beginPath();
    pen.moveTo(half, half);
    pen.arc(half, half, half + 4, a - 0.27, a + 0.27);
    pen.fill();
    const r = ((INNER + OUTER) / 2 / OUTER) * half;
    const x = half + Math.cos(a) * r;
    const y = half + Math.sin(a) * r + 5;
    pen.font = '900 112px "Archivo Variable", sans-serif';
    pen.strokeStyle = "#1b1626";
    pen.lineWidth = 17;
    pen.strokeText(String(hour), x, y);
    pen.fillStyle = "#fff3d8";
    pen.fillText(String(hour), x, y);
  }
  return texture(el);
}

/** Carved leaves in four groups around the clock. */
function leaves(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (const corner of [1, 3, 5, 7])
    for (let i = -3; i <= 3; i++) {
      const a = (corner * Math.PI) / 4 + i * 0.115;
      const long = 0.98 - Math.abs(i) * 0.14;
      const leaf = board(
        [
          [0, -0.17],
          [long * 0.55, -0.2],
          [long, 0],
          [long * 0.55, 0.2],
          [0, 0.17],
        ],
        0.09,
        0.03,
      )
        .rotateZ(a + i * 0.12)
        .translate(Math.cos(a) * 4.22, Math.sin(a) * 4.22, -0.52 + (3 - Math.abs(i)) * 0.03);
      parts.push(tint(leaf, i % 2 === 0 ? "#5e3420" : "#70432a"));
    }
  return parts;
}
