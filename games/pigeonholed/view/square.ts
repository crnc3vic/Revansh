import { merge, tint } from "@gamerr/kit/clay";
import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";

/** Where the statues stand. At z = 0 one unit is 100 pixels, and y = 0 is the middle of the picture. */
export const GROUND = -3.86;
/** The wall on which the pigeons wait. */
export const LEDGE = 0.86;
export const LEDGE_Z = -3;

const HOUSES = ["#e2a07c", "#8fb7a9", "#efc583", "#c98d86", "#9fb0c8", "#e6b89a", "#b9a3bd"];

/** A small old town in the morning: houses, an arcade for the pigeons, and paving. It never moves. */
export class Square {
  readonly group = new Group();
  private readonly clouds: Mesh;

  constructor() {
    const flat = new MeshBasicMaterial({ vertexColors: true });
    const sky = new Mesh(backdrop(), new MeshBasicMaterial({ vertexColors: true, depthWrite: false }));
    sky.position.z = -16;
    sky.renderOrder = -2;
    this.clouds = new Mesh(
      plain([
        ...[
          [-7, 4.6, 1.5],
          [-5.6, 4.9, 1.1],
          [6.2, 5.3, 1.3],
          [7.6, 5, 1.7],
        ].map(([x, y, r]) => tint(new CircleGeometry(r, 28).scale(1.5, 0.42, 1), "#fffaf0", x, y, 0)),
      ]),
      flat,
    );
    this.clouds.position.z = -15;
    const town = new Mesh(houses(), flat);
    town.position.z = -7;
    const stone = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const wall = new Mesh(arcade(), stone);
    wall.position.z = LEDGE_Z;
    wall.receiveShadow = true;
    const floor = new Mesh(paving(), stone);
    floor.receiveShadow = true;
    this.group.add(sky, this.clouds, town, wall, floor);
  }

  update(time: number): void {
    this.clouds.position.x = Math.sin(time * 0.03) * 2.5;
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}

/** Unlit things need no normals, and all parts must have the same fields. */
function plain(parts: BufferGeometry[]): BufferGeometry {
  for (const part of parts) part.deleteAttribute("normal");
  return merge(parts);
}

function backdrop(): BufferGeometry {
  const bands: [number, string][] = [
    [9, "#6fb6cf"],
    [4, "#a9d8de"],
    [0.5, "#fdeccb"],
    [-9, "#f6d6a8"],
  ];
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i + 1 < bands.length; i++) {
    const [top, a] = bands[i] as [number, string];
    const [bottom, b] = bands[i + 1] as [number, string];
    const light = new Color(a);
    const deep = new Color(b);
    for (const [x, y, c] of [
      [-20, top, light],
      [-20, bottom, deep],
      [20, bottom, deep],
      [-20, top, light],
      [20, bottom, deep],
      [20, top, light],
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

/** Gables in a row, each with a few windows. */
function houses(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  let x = -13;
  for (let i = 0; x < 13; i++) {
    const width = 2.3 + ((i * 37) % 5) * 0.28;
    const height = 2.6 + ((i * 53) % 7) * 0.24;
    const paint = HOUSES[i % HOUSES.length] as string;
    const middle = x + width / 2;
    parts.push(
      tint(new PlaneGeometry(width - 0.06, height + 4), paint, middle, height / 2 - 2, 0),
      tint(
        new CircleGeometry(width * 0.62, 3, -Math.PI / 6).scale(0.95, 0.72, 1),
        "#a2543f",
        middle,
        height + width * 0.2,
        0.01,
      ),
    );
    for (const row of [0.62, 1.75])
      for (const side of [-0.55, 0.55])
        parts.push(
          tint(new PlaneGeometry(0.52, 0.76), "#fff3da", middle + side, height - row, 0.02),
          tint(new PlaneGeometry(0.4, 0.64), "#4b6675", middle + side, height - row, 0.03),
        );
    x += width;
  }
  // The clock tower, which is always wrong.
  parts.push(
    tint(new PlaneGeometry(1.5, 9), "#d9c3a0", 2.2, 0.4, 0.04),
    tint(new CircleGeometry(1, 3, -Math.PI / 6).scale(1, 1.3, 1), "#4f6f73", 2.2, 5.3, 0.05),
    tint(new CircleGeometry(0.5, 32), "#fffdf6", 2.2, 4.1, 0.06),
    tint(new PlaneGeometry(0.06, 0.4), "#2c3640", 2.2, 4.26, 0.07),
    tint(new PlaneGeometry(0.3, 0.06), "#2c3640", 2.33, 4.1, 0.07),
  );
  return plain(parts);
}

/** A long wall with arches. Its top is the ledge. */
function arcade(): BufferGeometry {
  const parts = [
    tint(new BoxGeometry(26, 0.2, 1), "#efe0c2", 0, LEDGE - 0.1, 0),
    tint(new BoxGeometry(26, 0.62, 0.7), "#d9c4a0", 0, LEDGE - 0.5, 0),
    tint(new BoxGeometry(26, 4.4, 0.1), "#7d6a5b", 0, LEDGE - 3, -0.3),
  ];
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.95;
    parts.push(
      tint(new CylinderGeometry(0.17, 0.2, 3.5, 14), "#e6d4b2", x, LEDGE - 2.7, 0.1),
      tint(new BoxGeometry(0.54, 0.18, 0.6), "#efe0c2", x, LEDGE - 0.9, 0.06),
      tint(new ConeGeometry(0.42, 0.36, 4).rotateY(Math.PI / 4).rotateX(Math.PI), "#d9c4a0", x, LEDGE - 0.98, 0.02),
    );
  }
  return merge(parts);
}

function paving(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let row = 0; row < 10; row++)
    for (let i = -8; i <= 8; i++)
      parts.push(
        tint(
          new PlaneGeometry(1.86, 1.36).rotateX(-Math.PI / 2),
          ["#cdb892", "#c3ad86", "#d5c29d"][(row * 5 + i * 7 + 70) % 3] as string,
          i * 1.9 + (row % 2) * 0.95,
          GROUND,
          8.4 - row * 1.4,
        ),
      );
  parts.push(tint(new PlaneGeometry(40, 26).rotateX(-Math.PI / 2), "#a38e6c", 0, GROUND - 0.02, 0));
  return merge(parts);
}
