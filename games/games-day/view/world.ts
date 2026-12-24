import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  type CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { Text } from "../text/en.ts";
import { merge, move, part, TIN, turnX, turnZ } from "./model.ts";
import { crowd, fascia, label, wood } from "./print.ts";

/** What shiny tin reflects: a dark workshop with a warm lamp above and a cool window at the side. */
export function reflections(renderer: WebGLRenderer): Texture {
  const room = new Scene();
  const glow = (color: string, strength: number) =>
    new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: BackSide });
  const walls = new Mesh(new SphereGeometry(30, 24, 16), glow("#2b2a2c", 1));
  const box = new BoxGeometry(1, 1, 1);
  const lamp = new Mesh(box, new MeshBasicMaterial({ color: new Color("#ffdca6").multiplyScalar(9) }));
  lamp.position.set(-7, 15, 6);
  lamp.scale.set(12, 1, 7);
  const pane = new Mesh(box, new MeshBasicMaterial({ color: new Color("#9cc9e8").multiplyScalar(3) }));
  pane.position.set(18, 5, 6);
  pane.scale.set(1, 12, 9);
  const bench = new Mesh(box, new MeshBasicMaterial({ color: "#5d4030" }));
  bench.position.y = -7;
  bench.scale.set(50, 1, 50);
  room.add(walls, lamp, pane, bench);
  const maker = new PMREMGenerator(renderer);
  const { texture } = maker.fromScene(room, 0.03);
  maker.dispose();
  for (const m of [walls, lamp, pane, bench]) {
    m.geometry.dispose();
    m.material.dispose();
  }
  return texture;
}

/** Enamelled tin with colours per vertex. Shared by all toys and props of a set. */
export const enamel = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.28 });

/** A printed metal sheet that lies on the bench, with a rolled edge. */
export function sheet(map: CanvasTexture, wide: number, deep: number): Group {
  const group = new Group();
  const top = new Mesh(
    new PlaneGeometry(wide, deep),
    new MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.22, envMapIntensity: 0.55 }),
  );
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  group.add(top, rim(wide, deep));
  return group;
}

function rim(wide: number, deep: number): Mesh {
  const r = 0.16;
  const mesh = new Mesh(
    merge([
      part(new CylinderGeometry(r, r, wide, 10), TIN.cream, turnZ(Math.PI / 2), move(0, 0, deep / 2)),
      part(new CylinderGeometry(r, r, wide, 10), TIN.cream, turnZ(Math.PI / 2), move(0, 0, -deep / 2)),
      part(new CylinderGeometry(r, r, deep, 10), TIN.cream, turnX(Math.PI / 2), move(wide / 2, 0, 0)),
      part(new CylinderGeometry(r, r, deep, 10), TIN.cream, turnX(Math.PI / 2), move(-wide / 2, 0, 0)),
    ]),
    enamel(),
  );
  mesh.castShadow = true;
  return mesh;
}

/** The bench that everything stands on. */
export function bench(wide: number, deep: number): Mesh {
  const map = wood();
  map.repeat.set(wide / 46, deep / 46);
  const mesh = new Mesh(new PlaneGeometry(wide, deep), new MeshLambertMaterial({ map }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.35;
  mesh.receiveShadow = true;
  return mesh;
}

const BULB = new Color("#ffd796").multiplyScalar(1.25);

/** A grandstand of bent tin. It stands along x and faces +z, with its front at z = 0. */
export function stands(length: number, text: Text): Group {
  const group = new Group();
  const people = crowd();
  const sign = fascia(text.signs);
  const strip = (map: CanvasTexture, span: number, y0: number, z0: number, y1: number, z1: number, glow: number) => {
    const geometry = new BufferGeometry();
    const x = length / 2;
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-x, y0, z0, x, y0, z0, -x, y1, z1, x, y1, z1]), 3),
    );
    const u = length / span;
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, u, 0, 0, 1, u, 1]), 2));
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    geometry.computeVertexNormals();
    const mesh = new Mesh(
      geometry,
      new MeshLambertMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: glow }),
    );
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  strip(sign, 15, -0.3, 0, 1.5, 0, 0.14);
  strip(people, 13, 1.5, -0.5, 5.6, -4.6, 0.1);
  const frame: BufferGeometry[] = [
    part(new BoxGeometry(length, 0.16, 0.62), TIN.cream, move(0, 1.52, -0.25)),
    // A striped roof keeps the printed rain off the printed crowd.
    part(new BoxGeometry(length, 5.9, 0.2), TIN.deep, move(0, 4.2, -4.8)),
  ];
  const stripes = Math.round(length / 1.6);
  for (let i = 0; i < stripes; i++) {
    const x = -length / 2 + (i + 0.5) * (length / stripes);
    const color = i % 2 === 0 ? TIN.cream : TIN.brick;
    frame.push(part(new BoxGeometry(length / stripes, 0.12, 2.6), color, turnX(0.2), move(x, 7.3, -3.7)));
    frame.push(
      part(
        new CylinderGeometry(length / stripes / 2, length / stripes / 2, 0.1, 14, 1, false, -Math.PI / 2, Math.PI),
        color,
        turnX(Math.PI / 2),
        move(x, 7.02, -2.42),
      ),
    );
  }
  const metal = new Mesh(merge(frame), enamel());
  metal.castShadow = true;
  group.add(metal);

  const count = Math.round(length / 1.6);
  const bulbs = new InstancedMesh(new SphereGeometry(0.17, 10, 8), new MeshBasicMaterial({ color: BULB }), count);
  const at = new Matrix4();
  for (let i = 0; i < count; i++) bulbs.setMatrixAt(i, at.makeTranslation(-length / 2 + (i + 0.5) * 1.6, 1.78, 0.02));
  group.add(bulbs);
  return group;
}

const LABELS = [
  ["cocoa", "#6d2f28", TIN.cream],
  ["sardines", "#2f5f73", TIN.cream],
  ["tea", "#b98a3a", "#24423f"],
  ["nails", "#4d5a4a", TIN.cream],
] as const;

/** Giant household tins along a line behind the stands. They tell how small the toys are. */
export function shelf(length: number, z: number, text: Text): Group {
  const group = new Group();
  const maps = LABELS.map(([tin, base, band]) => label(text.tins[tin], base, band));
  const steel = new MeshStandardMaterial({ color: "#a9adad", roughness: 0.25, metalness: 0.75 });
  const papers = maps.map((map) => new MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.15 }));
  let i = 0;
  for (let x = -length / 2; x < length / 2; i++) {
    const r = 4.6 + ((i * 7) % 4) * 0.8;
    const h = 11 + ((i * 5) % 3) * 2.6;
    const can = new Group();
    const side = new Mesh(new CylinderGeometry(r, r, h, 36, 1, true), papers[i % papers.length]);
    side.position.y = h / 2;
    side.rotation.y = i * 1.3;
    const lids = new Mesh(new CylinderGeometry(r + 0.18, r + 0.18, 0.5, 36), steel);
    lids.position.y = h;
    can.add(side, lids);
    can.position.set(x + r, -0.3, z - r - ((i * 3) % 4));
    group.add(can);
    x += r * 2 + 1.5 + ((i * 11) % 5);
  }
  return group;
}
