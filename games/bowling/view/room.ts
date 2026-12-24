import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Texture,
  TorusGeometry,
  Vector2,
} from "three";
import { PINS, RULES } from "../sim/rules.ts";
import { ORDER, RAIL } from "./lane.ts";
import { carpetTexture, panelTexture, ROOM } from "./paint.ts";
import { merge, tint } from "./shapes.ts";

const WALL = -(PINS.pit + 0.55);

/** Everything that stands still: carpet, wall, the boxes around the pins, and the furniture beside the lanes. */
export function buildRoom(lanes: readonly number[], gap: number, soft: Texture): Group {
  const group = new Group();
  const wide = 44;
  const add = (mesh: Mesh, cast = false) => {
    mesh.receiveShadow = true;
    mesh.castShadow = cast;
    group.add(mesh);
    return mesh;
  };
  const carpet = carpetTexture();
  carpet.repeat.set(wide / 3.4, 24 / 3.4);
  const floor = add(
    new Mesh(new PlaneGeometry(wide, 24).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: carpet })),
  );
  floor.position.set(0, -0.14, 1);
  // First of all, because the mirror image in the boards is painted over it.
  floor.renderOrder = ORDER.floor;
  const panel = panelTexture();
  panel.repeat.set(wide / 13, 1);
  add(new Mesh(new PlaneGeometry(wide, 4.6), new MeshLambertMaterial({ map: panel }))).position.set(
    0,
    0.82 + 2.3,
    -(PINS.pit - 0.35),
  );
  const first = (lanes[0] as number) - gap / 2;
  const last = (lanes.at(-1) as number) + gap / 2;
  const parts = [
    tint(new BoxGeometry(wide, 7, 0.2).translate(0, 2, WALL - 0.4), "#081416"),
    // The lip under the panel, and the cornice above it.
    tint(new BoxGeometry(wide, 0.09, 0.14).translate(0, 0.82, -(PINS.pit - 0.37)), ROOM.brass),
    tint(new BoxGeometry(wide, 0.12, 0.2).translate(0, 5.42, -(PINS.pit - 0.37)), ROOM.walnut),
  ];
  parts.push(tint(new BoxGeometry(wide, 0.1, 1.4).translate(0, -0.16, -(PINS.pit + 0.72)), "#081416"));
  // Between two lanes stands a box that hides the pit.
  const box = (from: number, to: number) =>
    parts.push(
      tint(new BoxGeometry(to - from, 1, 1.9).translate((from + to) / 2, 0.34, -(PINS.pit - 0.5)), "#1d5257"),
      tint(
        new BoxGeometry(to - from + 0.02, 0.05, 0.05).translate((from + to) / 2, 0.8, -(PINS.pit - 1.46)),
        ROOM.brass,
      ),
    );
  const half = RAIL;
  box(-wide / 2, (lanes[0] as number) - half);
  for (let i = 1; i < lanes.length; i++) box((lanes[i - 1] as number) + half, (lanes[i] as number) - half);
  box((lanes.at(-1) as number) + half, wide / 2);
  // The approach, with a brass strip where the lanes begin.
  parts.push(
    tint(new BoxGeometry(last - first + 0.6, 0.14, 2.3).translate((first + last) / 2, -0.08, 1.16), "#8a4f2a"),
    tint(new BoxGeometry(last - first + 0.6, 0.03, 0.05).translate((first + last) / 2, 0, 0.03), ROOM.brass),
  );
  for (let x = first - 0.2; x < last + 0.3; x += 0.32)
    parts.push(tint(new BoxGeometry(0.015, 0.012, 2.28).translate(x, -0.012, 1.17), "#5f3119"));
  for (const x of lanes) {
    parts.push(tint(new CylinderGeometry(0.2, 0.24, 0.04, 28).translate(x, 0.01, 0.42), ROOM.brass));
    parts.push(tint(new CylinderGeometry(0.15, 0.15, 0.045, 24).translate(x, 0.012, 0.42), ROOM.dark));
  }
  for (const side of [-1, 1]) furnish(parts, side, side < 0 ? first : last);
  add(new Mesh(merge(parts), new MeshLambertMaterial({ vertexColors: true })), true);

  // A pool of light over each pin deck.
  for (const x of lanes) {
    const glow = new Mesh(
      new PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        map: soft,
        color: "#ffcf86",
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    glow.position.set(x, 0.02, -(RULES.length + 0.35));
    glow.renderOrder = 2;
    group.add(glow);
  }
  return group;
}

/** Sofas, small tables with drinks, and lamps, as far as the picture reaches. */
function furnish(parts: ReturnType<typeof tint>[], side: number, from: number): void {
  const at = (x: number) => from + side * x;
  const sofa = (x: number, z: number, color: string, dark: string) => {
    const long = 2.4;
    parts.push(
      tint(new BoxGeometry(0.95, 0.26, long).translate(at(x), 0.26, z), color),
      tint(new BoxGeometry(0.24, 0.62, long + 0.1).translate(at(x + 0.5), 0.5, z), dark),
    );
    for (const dz of [-1, 0, 1])
      parts.push(
        tint(new BoxGeometry(0.8, 0.1, long / 3 - 0.05).translate(at(x - 0.04), 0.43, z + (dz * long) / 3), color),
      );
    for (const dx of [-0.4, 0.5])
      for (const dz of [-1, 1])
        parts.push(tint(new CylinderGeometry(0.035, 0.02, 0.24, 6).translate(at(x + dx), 0, z + dz), ROOM.brass));
  };
  const table = (x: number, z: number) => {
    parts.push(
      tint(new CylinderGeometry(0.46, 0.44, 0.06, 28).translate(at(x), 0.52, z), ROOM.walnut),
      tint(new TorusGeometry(0.455, 0.02, 5, 28).rotateX(Math.PI / 2).translate(at(x), 0.54, z), ROOM.brass),
      tint(new CylinderGeometry(0.04, 0.04, 0.6, 8).translate(at(x), 0.2, z), ROOM.brass),
      tint(new CylinderGeometry(0.24, 0.27, 0.04, 20).translate(at(x), -0.1, z), ROOM.brass),
    );
    const glass = [
      [0.07, 0],
      [0.015, 0.02],
      [0.015, 0.12],
      [0.12, 0.25],
    ].map(([a, b]) => new Vector2(a, b));
    for (const [dx, dz, drink] of [
      [-0.14, 0.1, ROOM.coral],
      [0.16, -0.12, "#e2b33f"],
    ] as const) {
      parts.push(
        tint(new LatheGeometry(glass, 12).translate(at(x) + dx, 0.55, z + dz), "#cfe3dc"),
        tint(new CircleGeometry(0.105, 12).rotateX(-Math.PI / 2).translate(at(x) + dx, 0.79, z + dz), drink),
      );
    }
  };
  const lamp = (x: number, z: number) => {
    parts.push(
      tint(new CylinderGeometry(0.025, 0.025, 1.7, 6).translate(at(x), 0.75, z), ROOM.brass),
      tint(new CylinderGeometry(0.2, 0.22, 0.04, 18).translate(at(x), -0.1, z), ROOM.brass),
      tint(new SphereGeometry(0.27, 16, 12).translate(at(x), 1.7, z), "#ffdf9e"),
    );
  };
  sofa(2.5, -1, ROOM.coral, "#a63f2a");
  table(1.25, -1);
  lamp(2.9, -2.9);
  sofa(2.5, -5, "#2f7b7a", "#1f5a5c");
  table(1.25, -5);
  sofa(5.6, -1.4, "#c58f36", "#96691f");
  table(4.3, -1.4);
  sofa(5.6, -5, ROOM.coral, "#a63f2a");
  table(4.3, -5);
  lamp(6, -3.2);
}
