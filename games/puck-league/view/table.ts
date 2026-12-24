import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  type Material,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
} from "three";
import type { Team } from "../sim/index.ts";
import { RULES } from "../sim/rules.ts";
import { BRASS, roomFloor, tableTop, walnut } from "./paint.ts";
import { merge, tint } from "./shapes.ts";

const { halfX, halfZ, corner, gateMax } = RULES;
const RIM = 2.6;
/** Low, so that the near side does not hide the puck. */
const HEIGHT = 0.8;
const LENGTH = gateMax - RULES.gate[0] + 0.4;

export interface Table {
  group: Group;
  /** Slides the brass doors of a gate. `open` is half the opening. */
  setGate(team: Team, open: number): void;
  /** Light in the pocket behind a gate, 0 to 1. */
  setGlow(team: Team, glow: number): void;
}

export function buildTable(): Table {
  const group = new Group();
  const room = new Mesh(new PlaneGeometry(100, 62.5), new MeshLambertMaterial({ map: roomFloor() }));
  room.rotation.x = -Math.PI / 2;
  room.position.y = -3;
  const top = new Mesh(new PlaneGeometry(halfX * 2, halfZ * 2), new MeshLambertMaterial({ map: tableTop() }));
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  const brass = new MeshStandardMaterial({ color: BRASS, roughness: 0.25, metalness: 0.9, envMapIntensity: 1.1 });
  group.add(room, top, ...rim(brass));
  const door = merge([
    tint(new BoxGeometry(0.55, HEIGHT - 0.18, LENGTH), "#ffffff", 0, HEIGHT / 2 - 0.09, LENGTH / 2),
    tint(new CylinderGeometry(0.42, 0.42, HEIGHT + 0.35, 20), "#ffffff", 0, HEIGHT / 2 + 0.17, 0.1),
  ]);
  const gates = ([0, 1] as const).map((team) => {
    const side = team === 0 ? -1 : 1;
    const doors = [1, -1].map((z) => {
      const mesh = new Mesh(door, brass);
      mesh.position.x = side * (halfX + 0.28);
      if (z < 0) mesh.rotation.y = Math.PI;
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    });
    const velvet = new MeshStandardMaterial({
      color: team === 0 ? "#2d6d86" : "#a83a1e",
      emissive: team === 0 ? "#59c2e6" : "#ff7a35",
      emissiveIntensity: 0.25,
      roughness: 1,
    });
    const pocket = new Mesh(
      merge([
        tint(new BoxGeometry(RIM - 0.4, 0.1, gateMax * 2), "#ffffff", side * (halfX + RIM / 2 - 0.2), -0.05, 0),
        tint(
          new BoxGeometry(0.1, HEIGHT - 0.3, gateMax * 2),
          "#ffffff",
          side * (halfX + RIM - 0.42),
          HEIGHT / 2 - 0.15,
          0,
        ),
      ]),
      velvet,
    );
    pocket.receiveShadow = true;
    group.add(pocket);
    return { doors, velvet };
  });

  return {
    group,
    setGate(team, open) {
      gates[team]?.doors.forEach((mesh, i) => {
        mesh.position.z = i === 0 ? open : -open;
      });
    },
    setGlow(team, glow) {
      const gate = gates[team];
      if (gate) gate.velvet.emissiveIntensity = glow;
    },
  };
}

/** Two halves of walnut with a gap for each gate, and a brass line on top. */
function rim(brass: Material): Mesh[] {
  const outX = halfX + RIM;
  const half = (from: number, to: number, inner: number) => {
    const [ox, oz] = [halfX + to, halfZ + to];
    const [ix, iz] = [halfX + from, halfZ + from];
    const r = corner + from;
    const R = corner + to;
    const shape = new Shape();
    shape.moveTo(-ox, inner);
    shape.lineTo(-ox, oz - R);
    shape.absarc(-ox + R, oz - R, R, Math.PI, Math.PI / 2, true);
    shape.lineTo(ox - R, oz);
    shape.absarc(ox - R, oz - R, R, Math.PI / 2, 0, true);
    shape.lineTo(ox, inner);
    shape.lineTo(ix, inner);
    shape.lineTo(ix, iz - r);
    shape.absarc(ix - r, iz - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-ix + r, iz);
    shape.absarc(-ix + r, iz - r, r, Math.PI / 2, Math.PI, false);
    shape.closePath();
    return shape;
  };
  const wood = () =>
    new ExtrudeGeometry(half(0, RIM, gateMax), {
      depth: HEIGHT + 2.6,
      bevelSize: 0.12,
      bevelThickness: 0.12,
      bevelSegments: 2,
      curveSegments: 14,
    });
  const strip = () =>
    new ExtrudeGeometry(half(1.1, 1.38, gateMax), { depth: 0.06, bevelEnabled: false, curveSegments: 14 });
  // The shape lies in x and y. Turned one way it is the near half, the other way the far half.
  const lay = (geometry: BufferGeometry, turn: number, near: number, away: number) =>
    tint(geometry.rotateX(turn), "#ffffff", 0, turn > 0 ? near : away, 0);
  const turns = [Math.PI / 2, -Math.PI / 2];
  const blocks = turns.map((turn) => lay(wood(), turn, HEIGHT - 0.12, -2.72));
  for (const side of [-1, 1]) {
    const back = new BoxGeometry(0.4, HEIGHT + 2.6, gateMax * 2 + 0.2);
    blocks.push(tint(back, "#ffffff", side * (outX - 0.2), HEIGHT / 2 - 1.3, 0));
  }
  const walls = merge(blocks);
  // The grain runs along the long sides, as if the rim were cut from one board.
  const at = walls.getAttribute("position");
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) uv.set([at.getX(i) / 40, (at.getZ(i) + at.getY(i)) / 10], i * 2);
  walls.setAttribute("uv", new BufferAttribute(uv, 2));
  const body = new Mesh(walls, new MeshStandardMaterial({ map: walnut(), roughness: 0.38, envMapIntensity: 0.7 }));
  body.castShadow = body.receiveShadow = true;
  const line = new Mesh(merge(turns.map((turn) => lay(strip(), turn, HEIGHT + 0.07, HEIGHT + 0.01))), brass);
  return [body, line];
}
