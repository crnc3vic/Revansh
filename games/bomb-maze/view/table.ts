import { clamp, mix } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { State } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import { BOX, COLS, FLOOR, fallTime, GONE, MID_C, MID_R, RIBBON, ROWS, type TableId, WALL } from "../sim/tables.ts";
import { merge, parcelShape, tint } from "./shapes.ts";

const COUNT = COLS * ROWS;
const UP = new Vector3(0, 1, 0);

/** Muted, so that only players, charges and fire are bright. */
const LOOKS: Record<TableId, { floor: [string, string]; wall: string }> = {
  backRoom: { floor: ["#5d4c40", "#544439"], wall: "#7d918f" },
  longCounter: { floor: ["#465058", "#3e484f"], wall: "#a08a78" },
  townSquare: { floor: ["#574a54", "#4e424b"], wall: "#8a8f86" },
};

/** Everything that lies on the table: squares, walls, matchboxes and parcels. */
export class Table {
  readonly group = new Group();
  private readonly floor: InstancedMesh;
  private readonly walls: InstancedMesh;
  private readonly boxes: InstancedMesh;
  private readonly labels: InstancedMesh;
  private readonly ribbons: InstancedMesh;
  private readonly parcels: InstancedMesh;
  private readonly pit: Mesh;
  private shown: number[] = [];
  /** Which copy of the models stands on a square, for squares that began with a wall or a box. */
  private readonly slots = new Map<number, number>();
  /** Where walls stood, because the match forgets them once they have fallen. */
  private readonly walled = new Set<number>();
  private round = -1;
  private readonly matrix = new Matrix4();
  private readonly place = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly color = new Color();
  private readonly ember = new Color("#ff7a2a");
  private look = LOOKS.backRoom;

  constructor() {
    const painted = () => new MeshLambertMaterial({ vertexColors: true });
    this.floor = this.many(new BoxGeometry(0.975, 0.4, 0.975).translate(0, -0.2, 0), COUNT);
    this.walls = this.many(wallShape(), COUNT, painted());
    this.boxes = this.many(boxShape(), COUNT, painted());
    this.labels = this.many(
      new PlaneGeometry(0.78, 0.52).rotateX(-Math.PI / 2).translate(0, 0.545, 0),
      COUNT,
      new MeshLambertMaterial({ map: label() }),
    );
    this.ribbons = this.many(ribbonShape(), COUNT, painted());
    this.parcels = this.many(parcelShape(1), 60, painted());
    for (const mesh of [this.walls, this.boxes, this.ribbons, this.parcels]) mesh.castShadow = true;
    this.pit = new Mesh(new PlaneGeometry(COLS + 6, ROWS + 8), new MeshBasicMaterial({ map: glow() }));
    this.pit.rotation.x = -Math.PI / 2;
    this.pit.position.y = -4;
    this.group.add(this.pit, bench());
  }

  update(state: Readonly<State>, id: TableId, time: number): void {
    if (state.round !== this.round) {
      this.round = state.round;
      this.shown = [];
      this.look = LOOKS[id];
      for (let i = 0; i < COUNT; i++) {
        this.color.set(this.look.floor[((i % COLS) + Math.floor(i / COLS)) & 1] as string);
        this.floor.setColorAt(i, this.color.multiplyScalar(0.94 + mix(state.round, i) * 0.12));
      }
      this.slots.clear();
      this.walled.clear();
      state.cells.forEach((kind, i) => {
        if (kind === FLOOR) return;
        this.slots.set(i, this.slots.size);
        if (kind === WALL) this.walled.add(i);
      });
      for (const mesh of [this.walls, this.boxes, this.labels, this.ribbons]) mesh.count = this.slots.size;
      this.recolorWalls();
    }
    this.pit.visible = state.phase !== "ready" && state.phase !== "play";
    let changed = false;
    for (let i = 0; i < COUNT; i++) {
      const kind = state.cells[i] as number;
      const falling = state.phase === "lights" || state.phase === "won";
      if (kind === this.shown[i] && !falling) continue;
      changed = true;
      this.shown[i] = kind;
      this.square(state, i, kind, falling, time);
    }
    if (changed)
      for (const mesh of [this.floor, this.walls, this.boxes, this.labels, this.ribbons]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    for (let i = 0; i < this.parcels.count; i++) {
      const parcel = state.parcels[i];
      if (parcel) {
        this.place.set(parcel.c - MID_C, 0.12 + Math.sin(time * 4 + i) * 0.06, parcel.r - MID_R);
        this.turn.setFromAxisAngle(UP, time * 1.6 + i);
      }
      this.set(this.parcels, i, parcel ? 1 + Math.sin(time * 6 + i) * 0.05 : 0);
    }
    this.parcels.instanceMatrix.needsUpdate = true;
  }

  private recolorWalls(): void {
    // The wall's own colours are greys, and the table's look tints them.
    for (let i = 0; i < COUNT; i++) this.walls.setColorAt(i, this.color.set(this.look.wall));
  }

  private square(state: Readonly<State>, i: number, kind: number, falling: boolean, time: number): void {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    // During "won" the clock starts again, so squares that are gone just stay away.
    const left = state.phase === "lights" ? fallTime(c, r) - state.clock : kind === GONE ? -9 : 9;
    let y = 0;
    let size = 1;
    this.turn.identity();
    if (falling && left < RULES.fallWarning) {
      const heat = clamp(1 - left / RULES.fallWarning, 0, 1);
      if (left > 0) y = Math.sin(time * 34 + i * 2.4) * 0.03 * heat;
      else {
        y = -9 * left * left;
        size = left < -0.8 ? 0 : 1;
        this.turn.setFromAxisAngle(this.place.set(mix(i, 1) - 0.5, 0, mix(i, 2) - 0.5).normalize(), -left * 2.4);
      }
      this.color.set(this.look.floor[(c + r) & 1] as string).lerp(this.ember, heat * 0.85);
      this.floor.setColorAt(i, this.color);
    }
    this.place.set(c - MID_C, y, r - MID_R);
    this.set(this.floor, i, size);
    // A wall falls together with its square.
    const wall = kind === WALL || (kind === GONE && state.phase === "lights" && this.walled.has(i));
    const slot = this.slots.get(i);
    // Every wall and box has its own copy of the model. Free squares need none.
    if (slot === undefined) return;
    this.set(this.walls, slot, wall ? size : 0);
    if (Math.floor(mix(i, 5) * 2) === 0) this.turn.setFromAxisAngle(UP, Math.PI / 2);
    const box = kind === BOX || kind === RIBBON ? 1 : 0;
    this.set(this.boxes, slot, box);
    this.set(this.labels, slot, box);
    this.set(this.ribbons, slot, kind === RIBBON ? 1 : 0);
  }

  private set(mesh: InstancedMesh, i: number, size: number): void {
    mesh.setMatrixAt(i, this.matrix.compose(this.place, this.turn, this.size.setScalar(size)));
  }

  private many(geometry: BufferGeometry, count: number, material: Material = new MeshLambertMaterial()): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }
}

/** A square tin with a round screw lid. Low enough not to hide the square behind it. */
function wallShape(): BufferGeometry {
  return merge([
    tint(new RoundedBoxGeometry(0.97, 0.52, 0.97, 1, 0.08), "#8a8a8a", 0, 0.26, 0),
    tint(new CylinderGeometry(0.4, 0.42, 0.14, 18), "#ffffff", 0, 0.58, 0),
    tint(new CylinderGeometry(0.29, 0.29, 0.02, 18), "#b4b4b4", 0, 0.66, 0),
    tint(new BoxGeometry(0.985, 0.16, 0.985), "#3c3836", 0, 0.2, 0),
  ]);
}

/** A matchbox: a cardboard sleeve with the drawer a little open. */
function boxShape(): BufferGeometry {
  return merge([
    tint(new BoxGeometry(0.86, 0.54, 0.62), "#b98a52", 0, 0.27, 0),
    tint(new BoxGeometry(0.94, 0.44, 0.54), "#e6d3ac", 0, 0.27, 0),
    // The strips to strike a match on.
    tint(new BoxGeometry(0.8, 0.36, 0.65), "#5a3128", 0, 0.27, 0),
  ]);
}

function ribbonShape(): BufferGeometry {
  const gold = "#ffd34d";
  return merge([
    tint(new BoxGeometry(0.17, 0.58, 0.68), gold, 0, 0.28, 0),
    tint(new BoxGeometry(0.97, 0.58, 0.14), gold, 0, 0.28, 0),
    tint(new BoxGeometry(0.3, 0.1, 0.17).rotateY(0.6), "#fff0b0", 0.14, 0.64, 0.05),
    tint(new BoxGeometry(0.3, 0.1, 0.17).rotateY(-0.6), "#fff0b0", -0.14, 0.64, 0.05),
  ]);
}

/** The workbench around the table, with a wooden rim and some rockets that wait for their turn. */
function bench(): Group {
  const group = new Group();
  const [w, d] = [COLS / 2 + 0.05, ROWS / 2 + 0.05];
  const wood = "#7a5638";
  const rim = merge([
    tint(new RoundedBoxGeometry(COLS + 1, 0.62, 0.45, 2, 0.1), wood, 0, 0.02, -d - 0.22),
    tint(new RoundedBoxGeometry(COLS + 1, 0.62, 0.45, 2, 0.1), wood, 0, 0.02, d + 0.22),
    tint(new RoundedBoxGeometry(0.45, 0.62, ROWS + 0.1, 2, 0.1), wood, -w - 0.22, 0.02, 0),
    tint(new RoundedBoxGeometry(0.45, 0.62, ROWS + 0.1, 2, 0.1), wood, w + 0.22, 0.02, 0),
    // The bench itself, with a hole where the table falls away.
    tint(new BoxGeometry(60, 0.2, 20), "#2a2220", 0, -0.32, -d - 10.2),
    tint(new BoxGeometry(60, 0.2, 20), "#2a2220", 0, -0.32, d + 10.2),
    tint(new BoxGeometry(20, 0.2, ROWS + 1), "#2a2220", -w - 10.2, -0.32, 0),
    tint(new BoxGeometry(20, 0.2, ROWS + 1), "#2a2220", w + 10.2, -0.32, 0),
  ]);
  const rockets = [
    [-11.4, -4.6, 1.2],
    [-11.7, -1.2, 1.5],
    [-11.5, 2.9, 1.9],
    [11.5, -3.6, 1.7],
    [11.8, 0.4, 1.3],
    [11.4, 4.2, 1.5],
  ].flatMap(([x, z, turn], i) =>
    rocket(["#8c4a3a", "#3f6470", "#8a7440"][i % 3] as string, x as number, z as number, turn as number),
  );
  const wooden = new Mesh(merge([rim, ...rockets]), new MeshLambertMaterial({ vertexColors: true }));
  wooden.castShadow = wooden.receiveShadow = true;
  group.add(wooden);
  return group;
}

function rocket(color: string, x: number, z: number, turn: number): BufferGeometry[] {
  const lay = (g: BufferGeometry, y: number, paint: string) =>
    tint(
      g
        .translate(0, y, 0)
        .rotateX(Math.PI / 2)
        .rotateY(turn),
      paint,
      x,
      0.02,
      z,
    );
  return [
    lay(new CylinderGeometry(0.24, 0.24, 1.1, 12), 0, color),
    lay(new CylinderGeometry(0.25, 0.25, 0.14, 12), 0.3, "#d8c49a"),
    lay(new CylinderGeometry(0, 0.32, 0.5, 12), 0.8, "#d8c49a"),
    lay(new CylinderGeometry(0.04, 0.04, 1.8, 6), -1.2, "#a88a5e"),
  ];
}

function drawn(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The label on every matchbox: a rising spark. */
function label(): CanvasTexture {
  return drawn(192, 128, (pen) => {
    pen.fillStyle = "#e9d6ae";
    pen.fillRect(0, 0, 192, 128);
    pen.strokeStyle = "#7c3f2c";
    pen.lineWidth = 9;
    pen.strokeRect(10, 10, 172, 108);
    pen.translate(96, 64);
    pen.fillStyle = "#a65238";
    for (let i = 0; i < 12; i++) {
      pen.rotate(Math.PI / 6);
      pen.beginPath();
      pen.moveTo(0, -46);
      pen.lineTo(7, -20);
      pen.lineTo(-7, -20);
      pen.fill();
    }
    pen.beginPath();
    pen.arc(0, 0, 15, 0, 7);
    pen.fill();
  });
}

/** Embers under the table, seen once squares have fallen. */
function glow(): CanvasTexture {
  return drawn(256, 256, (pen) => {
    const fire = pen.createRadialGradient(128, 128, 10, 128, 128, 150);
    fire.addColorStop(0, "#8c3416");
    fire.addColorStop(0.55, "#4a1a10");
    fire.addColorStop(1, "#160a0a");
    pen.fillStyle = fire;
    pen.fillRect(0, 0, 256, 256);
  });
}
