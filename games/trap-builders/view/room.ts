import { damp } from "@gamerr/kit";
import {
  type BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import type { Block, Room, RoomId } from "../sim/rooms.ts";
import { box, dye, hem, outline, pad, puff, sew, stitch } from "./felt.ts";

const DEEP = -4;
const CREAM = "#f6ead0";
/** Height of the picture on the wall in units, and its size in pixels. */
const [WALL_W, WALL_H, SCALE] = [46, 26, 32];

interface Look {
  front: string;
  frontLight: string;
  sew: string;
}

const LOOKS: Record<RoomId, Look> = {
  laundry: { front: "#d5ecec", frontLight: "#f3fbfa", sew: "#8bb3b5" },
  balcony: { front: "#4d4468", frontLight: "#625884", sew: "#8a7fb0" },
  yard: { front: "#4f7a4a", frontLight: "#689a5c", sew: "#a9cf8c" },
};

/** The room behind and under the race. Built once for a match. */
export class RoomSet {
  readonly group = new Group();
  readonly drawer = new Group();
  private readonly back: Mesh<PlaneGeometry, MeshLambertMaterial>;
  private readonly waves: Mesh[];
  private readonly washing: Mesh[];
  private readonly made: BufferGeometry[] = [];
  private shut = 0;

  constructor(room: Room, material: Material, shadows: boolean) {
    const look = LOOKS[room.id];
    this.back = new Mesh(new PlaneGeometry(WALL_W, WALL_H), new MeshLambertMaterial({ map: paintWall(room.id) }));
    this.back.position.set(16, 6.4, -2.4);
    this.back.receiveShadow = shadows;

    const mesh = (parts: BufferGeometry[]) => {
      const m = new Mesh(sew(parts), material);
      m.castShadow = m.receiveShadow = shadows;
      this.made.push(m.geometry);
      return m;
    };
    const blocks = mesh([...room.blocks.flatMap(sewBlock), ...cabinet(room)]);
    this.waves = [0, 1].map((i) => {
      const m = mesh([wave(i === 0 ? look.front : look.frontLight), ...waveSeam(look.sew)]);
      m.position.set(16, i === 0 ? -1.35 : -1.75, 1.5 + i * 0.7);
      return m;
    });
    this.washing = hanging(room.id).map(({ parts, x, y }) => {
      const m = mesh(parts);
      m.position.set(x, y, -1.7);
      return m;
    });
    const [x, y, w] = room.drawer;
    this.drawer.position.set(x + w / 2, y, 0);
    this.drawer.add(mesh(drawerParts()));
    this.group.add(this.back, blocks, ...this.waves, ...this.washing, this.drawer);
  }

  /** `closed` is how far the drawer should be shut, 0 to 1. */
  update(dt: number, time: number, closed: number): void {
    this.waves.forEach((m, i) => {
      m.position.x = 16 + Math.sin(time * (0.5 + i * 0.2) + i * 2) * 1.2;
      m.position.y = (i === 0 ? -1.35 : -1.75) + Math.sin(time * 0.9 + i) * 0.12;
    });
    this.washing.forEach((m, i) => {
      m.rotation.z = Math.sin(time * 1.1 + i * 1.3) * 0.07;
    });
    this.shut += (closed - this.shut) * damp(10, dt);
    this.drawer.position.z = -this.shut * 1.5;
  }

  dispose(): void {
    for (const g of this.made) g.dispose();
    this.back.geometry.dispose();
    this.back.material.map?.dispose();
    this.back.material.dispose();
  }
}

const disc = (r: number, d: number, color: string, x: number, y: number, z: number) =>
  dye(new CylinderGeometry(r, r, d, 26).rotateX(Math.PI / 2), color, x, y, z);

/** One block of the room. Its front goes down below the picture when it stands on the ground. */
function sewBlock({ look, box: [x, y, w, h] }: Block): BufferGeometry[] {
  const low = y === 0 ? DEEP : y;
  const high = y + h - low;
  const [cx, cy, top] = [x + w / 2, low + high / 2, y + h];
  const front = 1.22;
  switch (look) {
    case "washer": {
      const r = Math.min(w, h) * 0.3;
      return [
        pad(w, high, 2.4, "#ece5d6", cx, cy, 0, 0.3),
        pad(w - 0.5, 0.5, 0.14, "#8fb7bd", cx, top - 0.46, front, 0.14),
        disc(0.13, 0.16, "#ff8c5a", x + w - 0.62, top - 0.46, front + 0.08),
        disc(0.13, 0.16, "#ffd24a", x + w - 1.02, top - 0.46, front + 0.08),
        dye(new TorusGeometry(r, 0.14, 8, 28), "#b3aa98", cx, top - 0.95 - r, front),
        disc(r, 0.06, "#4b7a92", cx, top - 0.95 - r, front),
        disc(r * 0.62, 0.05, "#79a9bb", cx - r * 0.15, top - 0.95 - r * 1.15, front + 0.03),
        ...hem(w, high, front, "#bcb29d", cx, cy),
      ];
    }
    case "crate":
      return [
        pad(w, high, 2.4, "#a87446", cx, cy, 0, 0.14),
        ...Array.from({ length: 4 }, (_, i) =>
          pad(w - 0.16, 0.76, 0.16, i % 2 ? "#c48e59" : "#d19c66", cx, top - 0.46 - i * 0.9, front, 0.1),
        ),
        pad(0.4, high - 0.2, 0.22, "#8f5f36", x + 0.34, cy, front + 0.05, 0.08),
        pad(0.4, high - 0.2, 0.22, "#8f5f36", x + w - 0.34, cy, front + 0.05, 0.08),
        ...stitch(x + 0.34, top - 0.3, x + 0.34, low, front + 0.18, "#e8c492"),
        ...stitch(x + w - 0.34, top - 0.3, x + w - 0.34, low, front + 0.18, "#e8c492"),
      ];
    case "ledge":
      return [
        pad(w, 1, 2.4, "#c98f58", cx, y + 0.5, 0, 0.2),
        ...hem(w, 1, front, "#f3d6a6", cx, y + 0.5),
        puff(
          outline([
            [-0.16, 0],
            [0.16, 0],
            [0.16, -0.9],
            [-0.16, -0.5],
          ]),
          1.6,
          "#8d5e38",
          x + 0.5,
          y,
          -0.5,
          0.05,
        ),
        puff(
          outline([
            [-0.16, 0],
            [0.16, 0],
            [0.16, -0.5],
            [-0.16, -0.9],
          ]),
          1.6,
          "#8d5e38",
          x + w - 0.5,
          y,
          -0.5,
          0.05,
        ),
      ];
    case "planter":
      return [
        pad(w - 0.2, high - 0.3, 2.2, "#bd6a49", cx, cy - 0.3, 0, 0.16),
        pad(w, 0.7, 2.5, "#d58460", cx, top - 0.5, 0, 0.16),
        pad(w - 0.1, 0.34, 2.3, "#6d9f56", cx, top - 0.17, 0, 0.14),
        ...stitch(x + 0.25, top - 0.55, x + w - 0.25, top - 0.55, front + 0.05, "#ffd9b8"),
        ...stitch(x + 0.4, top - 1.25, x + w - 0.4, top - 1.25, front - 0.09, "#e59c78"),
      ];
    case "shed":
      return [
        pad(w, high, 2.4, "#5f86a3", cx, cy, 0, 0.14),
        ...Array.from({ length: Math.round(w) }, (_, i) =>
          pad(0.82, high - 0.7, 0.14, i % 2 ? "#7ba2bc" : "#6e96b1", x + 0.5 + i, cy - 0.3, front, 0.1),
        ),
        pad(w, 0.6, 2.7, "#d98a55", cx, top - 0.3, 0, 0.2),
        ...stitch(x + 0.2, top - 0.3, x + w - 0.2, top - 0.3, front + 0.16, CREAM),
        pad(1.4, 1.4, 0.16, "#f7dc8d", cx, top - 2.1, front + 0.1, 0.2),
        box(0.12, 1.3, 0.1, "#4a6b84", cx, top - 2.1, front + 0.2),
        box(1.3, 0.12, 0.1, "#4a6b84", cx, top - 2.1, front + 0.2),
      ];
    case "wall": {
      const rows = Math.ceil(high / 0.62);
      const bricks: BufferGeometry[] = [];
      for (let row = 0; row < rows; row++) {
        const by = top - 0.62 - row * 0.62;
        for (let bx = x + (row % 2 ? 0.1 : -0.55); bx < x + w - 0.1; bx += 1.3) {
          const [l, r] = [Math.max(x + 0.1, bx), Math.min(x + w - 0.1, bx + 1.18)];
          if (r - l > 0.25 && by > low)
            bricks.push(
              pad(
                r - l,
                0.5,
                0.14,
                (row * 3 + Math.round(bx * 2)) % 4 ? "#a8705f" : "#b98272",
                (l + r) / 2,
                by,
                front,
                0.1,
              ),
            );
        }
      }
      return [
        pad(w, high, 2.4, "#7f5148", cx, cy, 0, 0.12),
        pad(w, 0.36, 2.7, "#dcc9a8", cx, top - 0.18, 0, 0.14),
        ...stitch(x + 0.2, top - 0.18, x + w - 0.2, top - 0.18, front + 0.16, "#a98f66"),
        ...bricks,
      ];
    }
    case "dresser": {
      const parts = [pad(w, high, 2.4, "#7a4f3c", cx, cy, 0, 0.14)];
      for (let dy = top - 0.95; dy > -2; dy -= 1.55) {
        parts.push(
          pad(w - 0.4, 1.36, 0.2, "#96654c", cx, dy, front, 0.16),
          ...hem(w - 0.4, 1.36, front + 0.11, "#c99a78", cx, dy, 0.18),
          dye(new SphereGeometry(0.16, 10, 8), "#f2c14e", cx, dy, front + 0.22),
        );
      }
      return parts;
    }
  }
}

/** The part of the dresser that the open drawer comes out of. */
function cabinet(room: Room): BufferGeometry[] {
  const [x, y, w] = room.drawer;
  const cx = x + w / 2;
  return [
    pad(w + 0.7, 2.9, 1.1, "#7a4f3c", cx, y + 1.45, -1.5, 0.14),
    pad(w + 1, 0.4, 1.7, "#96654c", cx, y + 2.95, -1.3, 0.14),
    pad(w + 0.1, 1.7, 0.1, "#2e2030", cx, y + 1.05, -0.94, 0.12),
    ...stitch(cx - w / 2 - 0.2, y + 2.95, cx + w / 2 + 0.2, y + 2.95, -0.42, "#f2c14e"),
  ];
}

/** The drawer itself, seen from the front, with other socks in it. Its origin is the middle of its floor. */
function drawerParts(): BufferGeometry[] {
  const pairs: BufferGeometry[] = [
    ["#e7b04f", -0.62],
    ["#6fa7a0", 0],
    ["#c9738a", 0.62],
  ].map(([color, x]) => dye(new SphereGeometry(0.36, 12, 8), color as string, x as number, 0.62, 0));
  return [
    pad(2.1, 0.2, 1.7, "#5e3b2c", 0, 0.12, 0, 0.06),
    pad(0.16, 0.8, 1.7, "#7a4f3c", -0.98, 0.44, 0, 0.06),
    pad(0.16, 0.8, 1.7, "#7a4f3c", 0.98, 0.44, 0, 0.06),
    pad(2.2, 0.92, 0.22, "#f0b04a", 0, 0.46, 0.95, 0.16),
    ...hem(2.2, 0.92, 1.07, "#fff1c9", 0, 0.46, 0.15),
    dye(new SphereGeometry(0.15, 10, 8), "#7a4f3c", 0, 0.46, 1.14),
    ...pairs,
  ];
}

function wave(color: string): BufferGeometry {
  const s = new Shape();
  const half = 24;
  s.moveTo(-half, -4);
  s.lineTo(half, -4);
  s.lineTo(half, 0.4);
  for (let x = half; x > -half; x -= 2) s.quadraticCurveTo(x - 1, x % 4 === 0 ? 1.1 : 0.9, x - 2, 0.4);
  return puff(s, 0.5, color, 0, 0, 0, 0.12);
}

const waveSeam = (color: string) => stitch(-22, 0.05, 22, 0.05, 0.27, color);

function hanging(id: RoomId): { parts: BufferGeometry[]; x: number; y: number }[] {
  const shirt = (color: string, light: string) => [
    puff(
      outline([
        [-0.6, -2.3],
        [0.6, -2.3],
        [0.6, -0.9],
        [1.05, -1.25],
        [1.3, -0.75],
        [0.6, 0],
        [0.25, 0],
        [0, -0.25],
        [-0.25, 0],
        [-0.6, 0],
        [-1.3, -0.75],
        [-1.05, -1.25],
        [-0.6, -0.9],
      ]),
      0.2,
      color,
    ),
    ...stitch(-0.5, -2.1, 0.5, -2.1, 0.12, light),
    ...stitch(0, -0.4, 0, -1.9, 0.12, light),
  ];
  const towel = (color: string, light: string) => [
    pad(1.7, 2.5, 0.16, color, 0, -1.25, 0, 0.12),
    pad(1.6, 0.3, 0.2, light, 0, -2, 0, 0.06),
    pad(1.6, 0.14, 0.2, light, 0, -1.6, 0, 0.04),
  ];
  const trousers = (color: string, light: string) => [
    puff(
      outline([
        [-0.65, 0],
        [0.65, 0],
        [0.8, -2.8],
        [0.15, -2.8],
        [0, -1],
        [-0.15, -2.8],
        [-0.8, -2.8],
      ]),
      0.2,
      color,
    ),
    ...stitch(-0.55, -0.25, 0.55, -0.25, 0.12, light),
  ];
  switch (id) {
    case "laundry":
      return [
        { parts: shirt("#7ea6a4", "#c5dcd6"), x: 6.6, y: 13.3 },
        { parts: towel("#a9b89a", "#d5dcbf"), x: 10.4, y: 13.1 },
        { parts: trousers("#6f8fa0", "#b7ccd4"), x: 20.6, y: 13.1 },
        { parts: shirt("#b59c8c", "#e0cfc0"), x: 24.4, y: 13.3 },
      ];
    case "balcony":
      return [
        { parts: towel("#8d6f8e", "#c4a3bd"), x: 8.2, y: 13.1 },
        { parts: shirt("#a87f78", "#dcb7a6"), x: 12.2, y: 13.1 },
      ];
    case "yard":
      return [
        { parts: towel("#8fa894", "#c8d8bd"), x: 10.2, y: 13.1 },
        { parts: trousers("#7c93ab", "#bccbd8"), x: 14.2, y: 13.1 },
        { parts: shirt("#b3a184", "#ded0b0"), x: 22, y: 13.1 },
      ];
  }
}

/** The wall as one picture of cloth. Muted, so that socks and traps stand out in front of it. */
function paintWall(id: RoomId): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = WALL_W * SCALE;
  canvas.height = WALL_H * SCALE;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  // In units of the room, with y pointing up.
  c.setTransform(SCALE, 0, 0, -SCALE, (WALL_W / 2 - 16) * SCALE, (WALL_H / 2 + 6.4) * SCALE);
  const rect = (x: number, y: number, w: number, h: number, color: string, r = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const seam = (color: string, wide: number, path: () => void) => {
    c.strokeStyle = color;
    c.lineWidth = wide;
    c.setLineDash([0.24, 0.17]);
    c.beginPath();
    path();
    c.stroke();
    c.setLineDash([]);
  };
  const sky = (top: string, bottom: string) => {
    const g = c.createLinearGradient(0, 17, 0, -4);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.fillRect(-10, -10, 60, 40);
  };
  const blob = (x: number, y: number, s: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    for (const [dx, dy, r] of [
      [-1.4, 0, 0.8],
      [-0.5, 0.45, 1.05],
      [0.7, 0.35, 0.95],
      [1.6, 0, 0.7],
    ] as const) {
      c.moveTo(x + dx * s + r * s, y + dy * s);
      c.arc(x + dx * s, y + dy * s, r * s, 0, 7);
    }
    c.fill();
    c.fillRect(x - 1.5 * s, y - 0.75 * s, 3.2 * s, 0.8 * s);
  };
  switch (id) {
    case "laundry": {
      rect(-10, -10, 60, 40, "#5d8a90");
      for (let y = -4; y < 9; y += 1.5)
        for (let x = -8; x < 40; x += 1.5)
          rect(x + 0.05, y + 0.05, 1.4, 1.4, (x * 2 + y * 6) % 7 === 0 ? "#76a3a5" : "#6b999d", 0.14);
      rect(-10, 9, 60, 0.6, "#3f6a72");
      seam("#a9cccb", 0.09, () => {
        c.moveTo(-10, 9.3);
        c.lineTo(46, 9.3);
      });
      // A round window with a wet street behind it.
      c.fillStyle = "#3f6a72";
      c.beginPath();
      c.arc(15.6, 11.4, 3.1, 0, 7);
      c.fill();
      c.fillStyle = "#a9c8cf";
      c.beginPath();
      c.arc(15.6, 11.4, 2.6, 0, 7);
      c.fill();
      c.save();
      c.clip();
      blob(14.6, 11.6, 0.9, "#c6dce0");
      blob(17.4, 10.4, 0.7, "#c6dce0");
      c.restore();
      rect(15.45, 8.8, 0.3, 5.2, "#3f6a72");
      rect(13, 11.25, 5.2, 0.3, "#3f6a72");
      break;
    }
    case "balcony": {
      sky("#5b5788", "#d99a83");
      c.fillStyle = "#efc08f";
      c.beginPath();
      c.arc(20.5, 7.6, 2.3, 0, 7);
      c.fill();
      blob(6, 11, 1.3, "#7d6f9c");
      blob(24, 12.4, 1.6, "#6f6595");
      for (const [x, w, h, color] of [
        [-6, 5, 7, "#71618a"],
        [-1.5, 4.5, 9, "#695a83"],
        [3.5, 5, 6.2, "#7a6890"],
        [8.6, 3.6, 8.4, "#6c5d86"],
        [12.6, 5.4, 5.6, "#77658d"],
        [18.2, 4, 7.2, "#6b5b84"],
        [22.4, 5, 5.4, "#7a6890"],
        [27.6, 4.2, 9.6, "#695a83"],
        [32, 6, 7, "#71618a"],
      ] as const) {
        rect(x, -6, w, h + 6, color, 0.2);
        for (let wy = h - 1.4; wy > 0; wy -= 1.7)
          for (let wx = x + 0.6; wx < x + w - 0.8; wx += 1.35)
            rect(wx, wy, 0.65, 0.9, (wx * 7 + wy * 3) % 5 < 1.6 ? "#e8bd83" : "#5b4d76", 0.1);
        seam("#9c8ab5", 0.07, () => c.roundRect(x + 0.2, -6, w - 0.4, h + 5.8, 0.2));
      }
      break;
    }
    case "yard": {
      sky("#6f9fbb", "#c3d7c4");
      c.fillStyle = "#f3dc9b";
      c.beginPath();
      c.arc(6.4, 12, 1.7, 0, 7);
      c.fill();
      seam("#fff3cf", 0.1, () => c.arc(6.4, 12, 2.1, 0, 7));
      blob(12, 10.4, 1.1, "#a9c6d2");
      blob(26, 11.6, 1.5, "#a9c6d2");
      for (let x = -9; x < 44; x += 3.4) blob(x, 3.4 + ((x * 7) % 3) * 0.4, 1.8, "#6d9270");
      rect(-10, -10, 60, 13, "#6d9270");
      for (let x = -8; x < 42; x += 1.3) {
        rect(x, -4, 1.1, 6.3, "#a99a7c", 0.3);
        seam("#cbbd9b", 0.07, () => {
          c.moveTo(x + 0.55, -3);
          c.lineTo(x + 0.55, 1.9);
        });
      }
      rect(-10, 0.6, 60, 0.6, "#93856a");
      break;
    }
  }
  // The line that the washing hangs on.
  c.strokeStyle = "#453b52";
  c.lineWidth = 0.09;
  c.beginPath();
  c.moveTo(-8, 14);
  c.quadraticCurveTo(16, 12.5, 40, 14);
  c.stroke();
  // Fibres over everything.
  c.setTransform(1, 0, 0, 1, 0, 0);
  let s = 11;
  const next = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 9000; i++) {
    const [x, y, a] = [next() * canvas.width, next() * canvas.height, next() * 6.3];
    c.strokeStyle = next() < 0.5 ? "rgba(255,255,255,.09)" : "rgba(30,20,50,.08)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
    c.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
