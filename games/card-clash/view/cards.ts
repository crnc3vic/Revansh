import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  type Matrix4,
  MeshStandardMaterial,
  type Scene,
} from "three";
import { skyOf } from "../sky.ts";
import { paper, texture } from "./shapes.ts";

export const CARD_WIDTH = 0.88;
export const CARD_HEIGHT = 1.25;

const CELL_WIDTH = 256;
const CELL_HEIGHT = 364;
const GRID = 4;
/** Faces 1 to 12 are the hours, 0 is the cuckoo, and this is the back. */
const BACK = 13;
const MOST = 72;
const INK = "#1b1626";
const CREAM = "#fff3d8";
const FONT = '"Archivo Variable", sans-serif';

/** All cards, as one instanced mesh for each face. Every card has the same back. */
export class CardSet {
  private readonly faces: InstancedMesh[];

  constructor(scene: Scene, shadows: boolean, cuckoo: string) {
    const material = new MeshStandardMaterial({ map: atlas(cuckoo), roughness: 0.55 });
    this.faces = Array.from({ length: BACK }, (_, face) => {
      const mesh = new InstancedMesh(cardShape(face), material, MOST);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    });
  }

  begin(): void {
    for (const mesh of this.faces) mesh.count = 0;
  }

  add(face: number, at: Matrix4): void {
    const mesh = this.faces[face];
    if (mesh && mesh.count < MOST) mesh.setMatrixAt(mesh.count++, at);
  }

  finish(): void {
    for (const mesh of this.faces) mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A rounded card: its face to the front and the common back behind it. */
function cardShape(face: number): BufferGeometry {
  const w = CARD_WIDTH / 2;
  const h = CARD_HEIGHT / 2;
  const r = 0.085;
  const rim: [number, number][] = [];
  for (const [cx, cy, from] of [
    [w - r, h - r, 0],
    [r - w, h - r, 1],
    [r - w, r - h, 2],
    [w - r, r - h, 3],
  ] as const)
    for (let i = 0; i <= 4; i++) {
      const a = ((from + i / 4) * Math.PI) / 2;
      rim.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const side = (cell: number, z: number) => {
    const flip = z < 0 ? -1 : 1;
    const point = (x: number, y: number) => {
      positions.push(x * flip, y, z);
      normals.push(0, 0, flip);
      uvs.push(
        ((cell % GRID) + 0.5 + x / CARD_WIDTH) / GRID,
        1 - (Math.floor(cell / GRID) + 0.5 - y / CARD_HEIGHT) / GRID,
      );
    };
    rim.forEach(([x, y], i) => {
      const [nx, ny] = rim[(i + 1) % rim.length] as [number, number];
      point(0, 0);
      point(x, y);
      point(nx, ny);
    });
  };
  side(face, 0.008);
  side(BACK, -0.008);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  return g;
}

function atlas(cuckoo: string) {
  const [el, pen] = paper(CELL_WIDTH * GRID, CELL_HEIGHT * GRID);
  for (let cell = 0; cell <= BACK; cell++) {
    pen.save();
    pen.translate((cell % GRID) * CELL_WIDTH, Math.floor(cell / GRID) * CELL_HEIGHT);
    pen.beginPath();
    pen.rect(0, 0, CELL_WIDTH, CELL_HEIGHT);
    pen.clip();
    if (cell === BACK) drawBack(pen);
    else if (cell === 0) drawCuckoo(pen, cuckoo);
    else drawHour(pen, cell);
    pen.restore();
  }
  return texture(el);
}

function frame(pen: CanvasRenderingContext2D, color: string): void {
  pen.strokeStyle = color;
  pen.lineWidth = 22;
  pen.beginPath();
  pen.roundRect(5, 5, CELL_WIDTH - 10, CELL_HEIGHT - 10, 26);
  pen.stroke();
}

function sky(pen: CanvasRenderingContext2D, top: string, low: string): void {
  const paint = pen.createLinearGradient(0, 0, 0, CELL_HEIGHT * 0.85);
  paint.addColorStop(0, top);
  paint.addColorStop(1, low);
  pen.fillStyle = paint;
  pen.fillRect(0, 0, CELL_WIDTH, CELL_HEIGHT);
}

function digits(pen: CanvasRenderingContext2D, text: string, x: number, y: number, size: number): void {
  pen.font = `900 ${size}px ${FONT}`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  pen.strokeStyle = INK;
  pen.lineWidth = size * 0.16;
  pen.strokeText(text, x, y);
  pen.fillStyle = CREAM;
  pen.fillText(text, x, y);
}

/** The sky at this hour: the sun is up from 3 to 9, the moon for the rest. */
function drawHour(pen: CanvasRenderingContext2D, hour: number): void {
  const { top, low } = skyOf(hour);
  sky(pen, top, low);
  const day = hour >= 3 && hour <= 9;
  const along = day ? (hour - 3) / 6 : (((hour + 3) % 12) + 0) / 6;
  const x = 30 + along * 196;
  const y = 216 - Math.sin(along * Math.PI) * 160;
  if (!day) {
    pen.fillStyle = CREAM;
    for (let i = 0; i < 16; i++) {
      pen.globalAlpha = 0.35 + ((i * 7) % 5) * 0.13;
      pen.beginPath();
      pen.arc((i * 83 + hour * 31) % 256, 20 + ((i * 47 + hour * 17) % 190), 1.5 + (i % 3), 0, 7);
      pen.fill();
    }
    pen.globalAlpha = 1;
  }
  pen.fillStyle = day ? "#fff0a8" : "#f2ecd8";
  pen.globalAlpha = 0.25;
  pen.beginPath();
  pen.arc(x, y, 46, 0, 7);
  pen.fill();
  pen.globalAlpha = 1;
  pen.beginPath();
  pen.arc(x, y, 31, 0, 7);
  pen.fill();
  if (!day) {
    pen.fillStyle = top;
    pen.beginPath();
    pen.arc(x + 13, y - 7, 26, 0, 7);
    pen.fill();
  }
  // Two rows of hills with firs, darker at night.
  for (const [base, color, bend] of [
    [262, day ? "#3f7a62" : "#2b3560", 0.9],
    [304, day ? "#23503f" : "#191f40", 2.4],
  ] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(0, CELL_HEIGHT);
    for (let i = 0; i <= 32; i++) pen.lineTo(i * 8, base + Math.sin(i * 0.2 + bend + hour * 0.4) * 17);
    pen.lineTo(CELL_WIDTH, CELL_HEIGHT);
    pen.fill();
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 61 + hour * 23 + base) % 240) + 8;
      const fy = base + Math.sin((fx / 8) * 0.2 + bend + hour * 0.4) * 17 + 4;
      pen.beginPath();
      pen.moveTo(fx - 11, fy);
      pen.lineTo(fx, fy - 40);
      pen.lineTo(fx + 11, fy);
      pen.fill();
    }
  }
  digits(pen, String(hour), 128, 190, hour > 9 ? 168 : 196);
  digits(pen, String(hour), 48, 52, 50);
  frame(pen, CREAM);
}

function drawCuckoo(pen: CanvasRenderingContext2D, name: string): void {
  sky(pen, "#f0a43a", "#d9582c");
  pen.fillStyle = "#ffd06b";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pen.beginPath();
    pen.moveTo(128, 178);
    pen.arc(128, 178, 260, a, a + Math.PI / 12);
    pen.fill();
  }
  // A bird in full cry.
  pen.fillStyle = INK;
  pen.beginPath();
  pen.ellipse(116, 214, 64, 52, -0.5, 0, 7);
  pen.fill();
  pen.beginPath();
  pen.arc(154, 150, 38, 0, 7);
  pen.fill();
  pen.beginPath();
  pen.moveTo(82, 226);
  pen.lineTo(24, 292);
  pen.lineTo(66, 288);
  pen.lineTo(110, 256);
  pen.fill();
  pen.fillStyle = CREAM;
  for (const [a, b] of [
    [134, 112],
    [160, 178],
  ] as const) {
    pen.beginPath();
    pen.moveTo(182, 138 + (a - 134) * 0.6);
    pen.lineTo(232, b);
    pen.lineTo(184, 160);
    pen.fill();
  }
  pen.beginPath();
  pen.arc(160, 142, 10, 0, 7);
  pen.fill();
  pen.beginPath();
  pen.ellipse(100, 218, 34, 20, -0.4, 0, 7);
  pen.fill();
  digits(pen, "★", 48, 54, 56);
  const word = name.toUpperCase();
  pen.font = `900 38px ${FONT}`;
  digits(pen, word, 128, 322, Math.min(38, (38 * 196) / pen.measureText(word).width));
  frame(pen, CREAM);
}

function drawBack(pen: CanvasRenderingContext2D): void {
  pen.fillStyle = "#7c2230";
  pen.fillRect(0, 0, CELL_WIDTH, CELL_HEIGHT);
  pen.strokeStyle = "#e9b44c";
  pen.lineWidth = 5;
  pen.beginPath();
  pen.roundRect(30, 30, 196, 304, 14);
  pen.stroke();
  // A carved rosette, and leaves above and below it.
  for (let i = 0; i < 12; i++) {
    pen.save();
    pen.translate(128, 182);
    pen.rotate((i / 12) * Math.PI * 2);
    pen.fillStyle = i % 3 === 0 ? CREAM : "#e9b44c";
    pen.beginPath();
    pen.ellipse(0, -52, 9, 27, 0, 0, 7);
    pen.fill();
    pen.restore();
  }
  pen.fillStyle = CREAM;
  pen.beginPath();
  pen.arc(128, 182, 15, 0, 7);
  pen.fill();
  pen.fillStyle = "#e9b44c";
  for (const y of [70, 294])
    for (const [x, turn] of [
      [96, -0.9],
      [128, 0],
      [160, 0.9],
    ] as const) {
      pen.beginPath();
      pen.ellipse(x, y, 8, 20, y > 182 ? Math.PI - turn : turn, 0, 7);
      pen.fill();
    }
  frame(pen, CREAM);
}
