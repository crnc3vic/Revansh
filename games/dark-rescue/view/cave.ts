import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from "three";
import { type State, steam } from "../sim/index.ts";
import { at, BOARDS, COLS, FLOOR, inside, LIFT, type Mine, PIT, ROCK, ROWS, spotOf, VENT } from "../sim/mine.ts";
import type { Glow } from "./glow.ts";
import { grain, merge, tint } from "./shapes.ts";

export const MID_X = (COLS - 1) / 2;
export const MID_Z = (ROWS - 1) / 2;
const PX = 44;
/** Door A is the sun, door B the moon. Plates carry the same sign. */
export const SIGNS = ["#ffb52e", "#58e0c0"] as const;

/** One mine: rock, floor, doors, plates, boards and vents. Built anew for each mine. */
export class Cave {
  readonly group = new Group();
  private readonly doors: Mesh[] = [];
  private readonly plates: { cap: Group; sign: MeshBasicMaterial; door: number }[] = [];
  private readonly boards = new Map<number, Mesh>();
  private readonly puffs: InstancedMesh | null;
  private readonly vents: number[] = [];
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();
  private readonly cage: Mesh;

  constructor(m: Mine, glow: Glow, name: number) {
    const floor = new Mesh(
      new PlaneGeometry(COLS, ROWS).rotateX(-Math.PI / 2),
      glow.adapt(new MeshLambertMaterial({ map: paintFloor(m, name) })),
    );
    this.group.add(floor, new Mesh(rock(m, name), glow.lit()), new Mesh(crystals(m, name), glow.lit(0.14)));

    m.doors.forEach((d, n) => {
      const sideways = m.kind[at(d.x - 1, d.y)] === ROCK;
      const slab = new Mesh(
        merge([
          tint(new BoxGeometry(sideways ? 1.06 : 0.62, 1.25, sideways ? 0.62 : 1.06), "#8b93a8", 0, 0.62, 0),
          tint(new BoxGeometry(sideways ? 0.92 : 0.68, 0.12, sideways ? 0.68 : 0.92), "#5d6478", 0, 0.85, 0),
          tint(new BoxGeometry(sideways ? 0.92 : 0.68, 0.12, sideways ? 0.68 : 0.92), "#5d6478", 0, 0.35, 0),
        ]),
        glow.lit(0.05),
      );
      slab.position.set(d.x - MID_X, 0, d.y - MID_Z);
      const sign = new Mesh(signShape(n, 0.3), new MeshBasicMaterial({ color: SIGNS[n] }));
      sign.position.y = 1.27;
      slab.add(sign);
      this.doors.push(slab);
      this.group.add(slab);
    });
    m.plates.forEach(({ i, door }) => {
      const { x, y } = spotOf(i);
      const cap = new Group();
      const sign = new MeshBasicMaterial({ color: SIGNS[door] });
      const mark = new Mesh(signShape(door, 0.27), sign);
      mark.position.y = 0.125;
      cap.add(
        new Mesh(
          merge([
            tint(new CylinderGeometry(0.44, 0.47, 0.1, 24), "#737b90", 0, 0.05, 0),
            tint(new CylinderGeometry(0.38, 0.38, 0.03, 24), "#3c4256", 0, 0.11, 0),
          ]),
          glow.lit(0.06),
        ),
        mark,
      );
      cap.position.set(x - MID_X, 0, y - MID_Z);
      this.plates.push({ cap, sign, door });
      this.group.add(cap);
    });
    for (let i = 0; i < m.kind.length; i++) {
      const { x, y } = spotOf(i);
      if (m.kind[i] === VENT) this.vents.push(i);
      if (m.kind[i] !== BOARDS) continue;
      const board = new Mesh(
        merge(
          [-0.32, 0, 0.32].map((z, k) =>
            tint(
              new BoxGeometry(1.02, 0.07, 0.28).rotateY((grain(i, k) - 0.5) * 0.12),
              k === 1 ? "#9a6b41" : "#83572f",
              0,
              0.02 + k * 0.004,
              z,
            ),
          ),
        ),
        glow.lit(),
      );
      board.position.set(x - MID_X, 0, y - MID_Z);
      this.boards.set(i, board);
      this.group.add(board);
    }
    if (this.vents.length > 0) {
      const cloud = new MeshBasicMaterial({ color: "#cfd9e6", transparent: true, opacity: 0.34, depthWrite: false });
      this.puffs = new InstancedMesh(new CylinderGeometry(0.34, 0.2, 0.5, 9), cloud, this.vents.length * 4);
      this.puffs.frustumCulled = false;
      this.group.add(this.puffs);
    } else this.puffs = null;
    this.cage = new Mesh(cage(m), glow.lit(0.1));
    this.group.add(this.cage);
  }

  /** `rise` lifts the cage at the end, in squares. */
  update(state: Readonly<State>, time: number, rise: number): void {
    this.doors.forEach((slab, n) => {
      slab.position.y = -1.3 * (state.doors[n] as number);
    });
    this.plates.forEach(({ cap, sign, door }, n) => {
      const pressed = state.plates[n] === true;
      cap.position.y += ((pressed ? -0.07 : 0) - cap.position.y) * 0.3;
      sign.color.set(SIGNS[door] as string).multiplyScalar(pressed ? 1.5 : 0.5 + 0.12 * Math.sin(time * 3 + n));
    });
    for (const [i, board] of this.boards) {
      const left = state.cracks[i];
      board.visible = left !== 0;
      board.position.y = left ? -0.03 + Math.sin(time * 60 + i) * 0.03 : 0;
    }
    this.vents.forEach((i, n) => {
      const beat = steam(state, i);
      const { x, y } = spotOf(i);
      for (let k = 0; k < 4; k++) {
        const life = (time * 1.9 + k / 4 + grain(i, k)) % 1;
        const big = beat > 0 ? 0.7 + life * 1.1 : beat > -1 ? 0.18 + life * 0.25 : 0;
        this.spot.set(x - MID_X + (grain(i, k, 2) - 0.5) * 0.3, life * (beat > 0 ? 1.5 : 0.5), y - MID_Z);
        this.puffs?.setMatrixAt(
          n * 4 + k,
          this.matrix.compose(this.spot, this.turn, this.size.setScalar(big * (1 - life * 0.5))),
        );
      }
    });
    if (this.puffs) this.puffs.instanceMatrix.needsUpdate = true;
    this.cage.position.y = rise;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
  }
}

/** A sun with rays, or a crescent, lying flat. */
function signShape(door: number, size: number): BufferGeometry {
  const flat =
    door === 0
      ? merge([
          tint(new CylinderGeometry(size * 0.5, size * 0.5, 0.02, 18), "#ffffff"),
          ...Array.from({ length: 8 }, (_, k) => {
            const a = (k / 8) * Math.PI * 2;
            return tint(
              new BoxGeometry(size * 0.34, 0.02, size * 0.13).rotateY(-a),
              "#ffffff",
              Math.cos(a) * size * 0.82,
              0,
              Math.sin(a) * size * 0.82,
            );
          }),
        ])
      : tint(
          new TorusGeometry(size * 0.62, size * 0.24, 4, 20, Math.PI * 1.25).rotateX(-Math.PI / 2).scale(1, 0.1, 1),
          "#ffffff",
        );
  return flat;
}

function rock(m: Mine, name: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const tones = ["#6b6480", "#746b84", "#625b78", "#7b6c80"];
  for (let y = -1; y <= ROWS; y++) {
    for (let x = -1; x <= COLS; x++) {
      if (inside(x, y) && m.kind[at(x, y)] !== ROCK) continue;
      let near = false;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (inside(x + dx, y + dy) && m.kind[at(x + dx, y + dy)] !== ROCK) near = true;
      const tall = near ? 0.95 + grain(name, x, y) * 0.35 : 1.35 + grain(name, x, y) * 0.5;
      const block = new BoxGeometry(1, tall, 1, near ? 2 : 1, near ? 2 : 1, near ? 2 : 1);
      const p = block.getAttribute("position");
      for (let k = 0; k < p.count; k++) {
        // Corners that touch keep together, because they move by their place in the mine.
        const [px, py, pz] = [p.getX(k), p.getY(k), p.getZ(k)];
        const [wx, wz] = [Math.round((x + px) * 4), Math.round((y + pz) * 4)];
        const top = py > 0;
        const lean = top ? 0.2 : 0.09;
        p.setXYZ(
          k,
          px * (top ? 0.97 : 1) + (grain(wx, wz, 1, Math.round(py * 3)) - 0.5) * lean,
          py + (top ? (grain(wx, wz, 2) - 0.5) * 0.3 : 0),
          pz * (top ? 0.97 : 1) + (grain(wx, wz, 3, Math.round(py * 3)) - 0.5) * lean,
        );
      }
      const flat = block.toNonIndexed();
      block.dispose();
      flat.computeVertexNormals();
      parts.push(
        tint(flat, tones[Math.floor(grain(name, x, y, 5) * 4)] as string, x - MID_X, tall / 2 - 0.02, y - MID_Z),
      );
    }
  }
  return merge(parts);
}

/** Rose and amber salt, growing where wall meets floor. */
function crystals(m: Mine, name: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const colors = ["#ff9d8a", "#ffc08f", "#ffd9c4", "#f77f86"];
  for (let i = 0; i < m.kind.length; i++) {
    if (m.kind[i] !== ROCK || grain(name, i, 11) > 0.42) continue;
    const { x, y } = spotOf(i);
    const sides = [
      [1, 0],
      [-1, 0],
      [0, 1],
    ].filter(([dx, dy]) => {
      const [nx, ny] = [x + (dx as number), y + (dy as number)];
      return inside(nx, ny) && m.kind[at(nx, ny)] === FLOOR;
    });
    const side = sides[Math.floor(grain(name, i, 12) * sides.length)];
    if (!side) continue;
    const [dx, dy] = side as [number, number];
    for (let k = 0; k < 4; k++) {
      const tall = 0.25 + grain(i, k, 13) * 0.6;
      const along = (grain(i, k, 14) - 0.5) * 0.7;
      const spike = new ConeGeometry(0.07 + tall * 0.13, tall, 5).translate(0, tall / 2, 0);
      spike.rotateZ(-dx * (0.3 + grain(i, k, 15) * 0.7) + (dy !== 0 ? along : 0));
      spike.rotateX(dy * (0.3 + grain(i, k, 16) * 0.7) + (dx !== 0 ? along : 0));
      const flat = spike.toNonIndexed();
      spike.dispose();
      flat.computeVertexNormals();
      parts.push(
        tint(
          flat,
          colors[Math.floor(grain(i, k, 17) * 4)] as string,
          x - MID_X + dx * 0.47 + (dy !== 0 ? along : 0),
          0.1 + grain(i, k, 18) * 0.5,
          y - MID_Z + dy * 0.47 + (dx !== 0 ? along : 0),
        ),
      );
    }
  }
  return merge(parts);
}

/** The open cage of the lift: a platform, four posts and a beam with a wheel. */
function cage(m: Mine): BufferGeometry {
  const spots = m.lift.map(spotOf);
  const x0 = Math.min(...spots.map((s) => s.x)) - 0.42 - MID_X;
  const x1 = Math.max(...spots.map((s) => s.x)) + 0.42 - MID_X;
  const z0 = Math.min(...spots.map((s) => s.y)) - 0.42 - MID_Z;
  const z1 = Math.max(...spots.map((s) => s.y)) + 0.42 - MID_Z;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const iron = "#d9a441";
  const parts = [
    tint(new BoxGeometry(x1 - x0, 0.08, z1 - z0), "#a77a3c", cx, 0.04, cz),
    ...Array.from({ length: 7 }, (_, k) =>
      tint(new BoxGeometry(0.05, 0.03, z1 - z0), "#6d4a22", x0 + ((k + 0.5) / 7) * (x1 - x0), 0.09, cz),
    ),
    tint(new BoxGeometry(x1 - x0 + 0.1, 0.09, 0.09), iron, cx, 1.75, z0),
    tint(new TorusGeometry(0.3, 0.06, 6, 20), iron, cx, 2.05, z0),
  ];
  for (const x of [x0, x1]) parts.push(tint(new BoxGeometry(0.1, 1.8, 0.1), iron, x, 0.9, z0));
  for (const x of [x0, x1]) parts.push(tint(new BoxGeometry(0.1, 0.5, 0.1), iron, x, 0.25, z1));
  return merge(parts);
}

/** Trodden salt, cart rails, black pits and iron grates. */
function paintFloor(m: Mine, name: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = COLS * PX;
  canvas.height = ROWS * PX;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#8a7a86";
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < m.kind.length; i++) {
    const { x, y } = spotOf(i);
    const [px, py] = [x * PX, y * PX];
    const kind = m.kind[i];
    if (kind === ROCK) continue;
    const zone = m.zone[i] as number;
    const base =
      kind === LIFT
        ? [176, 134, 84]
        : [
            [172, 158, 156],
            [160, 146, 164],
            [150, 138, 170],
          ][Math.max(0, zone) % 3];
    const tone = 0.86 + grain(name, i, 21) * 0.2;
    g.fillStyle = `rgb(${(base as number[]).map((c) => Math.round(c * tone)).join()})`;
    g.fillRect(px, py, PX, PX);
    // Flagstones with worn edges.
    g.strokeStyle = "rgba(40,28,52,0.28)";
    g.lineWidth = 2;
    g.strokeRect(px + 1, py + 1, PX - 2, PX - 2);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = grain(i, k, 22) > 0.5 ? "rgba(255,226,214,0.28)" : "rgba(50,36,62,0.22)";
      const s = 1.5 + grain(i, k, 23) * 4;
      g.fillRect(px + grain(i, k, 24) * (PX - s), py + grain(i, k, 25) * (PX - s), s, s);
    }
    if (kind === VENT) {
      g.fillStyle = "#2b2a35";
      g.beginPath();
      g.arc(px + PX / 2, py + PX / 2, PX * 0.4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#e2572f";
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = "#8d8fa3";
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        g.moveTo(px + PX * 0.18, py + PX / 2 + k * 9);
        g.lineTo(px + PX * 0.82, py + PX / 2 + k * 9);
        g.stroke();
      }
    }
    if (kind === PIT || kind === BOARDS) {
      g.fillStyle = "#07060c";
      g.fillRect(px, py, PX, PX);
      const open = (dx: number, dy: number) => {
        const k = m.kind[at(x + dx, y + dy)];
        return k !== PIT && k !== BOARDS;
      };
      g.fillStyle = "#d8b9b2";
      if (open(0, -1)) g.fillRect(px, py, PX, 5);
      if (open(0, 1)) g.fillRect(px, py + PX - 5, PX, 5);
      if (open(-1, 0)) g.fillRect(px, py, 5, PX);
      if (open(1, 0)) g.fillRect(px + PX - 5, py, 5, PX);
    }
  }
  // Straw in the pen.
  for (let k = 0; k < 60; k++) {
    g.save();
    g.translate((m.pen.x + 0.5 + (grain(k, 31) - 0.5) * 1.7) * PX, (m.pen.y + 0.5 + (grain(k, 32) - 0.5) * 1.4) * PX);
    g.rotate(grain(k, 33) * 6.3);
    g.fillStyle = grain(k, 34) > 0.5 ? "#e5c66a" : "#c49b41";
    g.fillRect(-9, -1.5, 18, 3);
    g.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
