import {
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { RULES } from "../sim/rules.ts";
import { type Disc, TARGETS } from "../sim/targets.ts";
import { knotFace, logFace, targetFace } from "./paint.ts";

const THICK = 0.8;
/** The front of the wood pile. Axes that miss hit it. */
export const PILE = -1.7;

/** A wall of stacked logs, the beam in front, lamps on a wire, and the bell. */
export function buildYard(low: boolean): { group: Group; bell: Group } {
  const group = new Group();
  const spots: [number, number, number][] = [];
  const gap = 0.94;
  for (let row = 0; row < 16; row++) {
    for (let i = 0; i < 27; i++) {
      const x = (i - 13 + (row % 2) / 2) * gap;
      spots.push([x + (Math.random() - 0.5) * 0.09, (row - 7.4) * gap * 0.866 + (Math.random() - 0.5) * 0.07, 0]);
    }
  }
  const side = new MeshLambertMaterial({ color: "#1b3138" });
  const logs = new InstancedMesh(
    new CylinderGeometry(1, 1, 1.6, low ? 9 : 16).rotateX(Math.PI / 2),
    [side, new MeshLambertMaterial({ map: logFace() }), side],
    spots.length,
  );
  const matrix = new Matrix4();
  const color = new Color();
  const tones = ["#33545d", "#3a5e66", "#2c4a55", "#436a6e", "#304f51"];
  spots.forEach(([x, y], i) => {
    const r = 0.43 + Math.random() * 0.06;
    matrix.makeRotationZ(Math.random() * 6).scale(new Vector3(r, r, 1));
    matrix.setPosition(x, y, PILE - 0.8 + (Math.random() - 0.7) * 0.4);
    logs.setMatrixAt(i, matrix);
    logs.setColorAt(i, color.set(tones[i % tones.length] as string).multiplyScalar(0.85 + Math.random() * 0.3));
  });
  logs.receiveShadow = true;
  group.add(logs);

  const timber = new MeshStandardMaterial({ color: "#6b4630", roughness: 0.85 });
  const rail = new Mesh(new BoxGeometry(26, 1.5, 0.6), timber);
  rail.position.set(0, -5.35, 1.9);
  const top = new Mesh(new BoxGeometry(26, 0.5, 0.7), timber);
  top.position.set(0, 5.55, -0.2);
  for (const mesh of [rail, top]) {
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const wire = new CatmullRomCurve3(
    Array.from({ length: 33 }, (_, i) => {
      const x = (i - 16) * 0.75;
      return new Vector3(x, 4.35 + 0.75 * ((((x + 12) % 6) - 3) / 3) ** 2, 0.7);
    }),
  );
  group.add(new Mesh(new TubeGeometry(wire, 90, 0.025, 4), new MeshBasicMaterial({ color: "#141d20" })));
  const lamps = new InstancedMesh(new SphereGeometry(0.13, 12, 8), new MeshBasicMaterial({ color: "#ffd98a" }), 21);
  const halos = new InstancedMesh(
    new CircleGeometry(0.42, 20),
    new MeshBasicMaterial({ color: "#ffb84d", transparent: true, opacity: 0.16, depthWrite: false }),
    21,
  );
  for (let i = 0; i < 21; i++) {
    const at = wire.getPoint((i + 0.5) / 21);
    lamps.setMatrixAt(i, matrix.makeTranslation(at.x, at.y - 0.16, at.z));
    halos.setMatrixAt(i, matrix.makeTranslation(at.x, at.y - 0.16, at.z - 0.05));
  }
  group.add(lamps, halos);

  const bell = new Group();
  const brass = new MeshStandardMaterial({ color: "#e0a63a", roughness: 0.32, metalness: 0.55, emissive: "#7a4a0c" });
  const outline = [
    [0.02, 0],
    [0.24, -0.04],
    [0.34, -0.2],
    [0.4, -0.55],
    [0.52, -0.78],
    [0.66, -0.9],
    [0.62, -0.96],
  ].map(([x, y]) => new Vector2(x, y));
  const clapper = new Mesh(new SphereGeometry(0.14, 12, 8), timber);
  clapper.position.y = -0.98;
  const ring = new Mesh(new TorusGeometry(0.12, 0.04, 6, 14), brass);
  ring.position.y = 0.08;
  bell.add(new Mesh(new LatheGeometry(outline, 26), brass), clapper, ring);
  bell.position.set(7.4, 4.55, 1);
  bell.scale.setScalar(1.15);
  group.add(bell);
  return { group, bell };
}

/** The slices of one target with everything that holds them up. */
export class TargetModel {
  readonly group = new Group();
  readonly discs: Group[];
  private readonly knot: Mesh;
  private readonly number: number;
  private readonly frame = new Group();

  constructor(number: number, times: number) {
    this.number = number;
    const target = TARGETS[number] as (typeof TARGETS)[number];
    const r = target.radius;
    const face = new MeshStandardMaterial({ map: targetFace(r, times), roughness: 0.8 });
    const bark = new MeshStandardMaterial({ color: "#4a2f22", roughness: 1, flatShading: true });
    // The bark is uneven, so the slice does not look like a coin.
    const rim = new CylinderGeometry(r * 1.045, r * 1.03, THICK, 40, 1, true).rotateX(Math.PI / 2);
    const p = rim.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      const wave = 1 + 0.012 * Math.sin(a * 9) + 0.01 * Math.sin(a * 17 + 2);
      p.setXY(i, p.getX(i) * wave, p.getY(i) * wave);
    }
    rim.computeVertexNormals();
    const edge = new TorusGeometry(r * 1.02, 0.055, 6, 60);
    this.discs = target.at(0).map(() => {
      const disc = new Group();
      const front = new Mesh(new CircleGeometry(r * 1.02, 64), face);
      const side = new Mesh(rim, bark);
      const lip = new Mesh(edge, bark);
      side.position.z = -THICK / 2;
      side.castShadow = true;
      front.receiveShadow = true;
      disc.add(front, side, lip);
      this.group.add(disc);
      return disc;
    });
    this.knot = new Mesh(
      new CircleGeometry(RULES.knotRadius, 32),
      new MeshBasicMaterial({ map: knotFace(times), transparent: true }),
    );
    this.knot.position.z = 0.015;
    // Seen through the axes, so that everyone can always find the knot.
    const halo = new Mesh(
      new TorusGeometry(RULES.knotRadius + 0.03, 0.045, 6, 40),
      new MeshBasicMaterial({ color: "#ffcf4d", depthTest: false, transparent: true }),
    );
    halo.renderOrder = 1;
    this.knot.add(halo);
    this.hold(target.at(0));
    this.group.add(this.frame);
  }

  private hold(discs: Disc[]): void {
    const timber = new MeshStandardMaterial({ color: "#7d5236", roughness: 0.85 });
    const beam = (x: number, y: number, length: number, turn: number, z = -1.15) => {
      const mesh = new Mesh(new BoxGeometry(0.42, length, 0.36), timber);
      mesh.position.set(x, y, z);
      mesh.rotation.z = turn;
      mesh.castShadow = mesh.receiveShadow = true;
      this.frame.add(mesh);
    };
    switch (this.number) {
      case 2:
        // Two ropes from high above. They turn with the slice.
        beam(-1.2, 5.6, 8, 0);
        beam(1.2, 5.6, 8, 0);
        break;
      case 3:
        for (const { x } of discs) beam(x, 0, 14, 0);
        break;
      case 4:
        for (const turn of [0, Math.PI / 2]) beam(0, 0, 5.4, turn);
        break;
      default:
        beam(-2.3, -2.4, 9, -0.42);
        beam(2.3, -2.4, 9, 0.42);
    }
  }

  update(discs: Disc[], knot: { disc: number; u: number; v: number } | null, time: number): void {
    discs.forEach((d, i) => {
      const group = this.discs[i] as Group;
      group.position.x = d.x;
      group.position.y = d.y;
      group.rotation.z = d.angle;
    });
    const first = discs[0] as Disc;
    if (this.number === 2) {
      this.frame.position.set(first.x, first.y, 0);
      this.frame.rotation.z = first.angle;
    }
    if (this.number === 4) this.frame.rotation.z = first.angle;
    this.knot.visible = knot !== null;
    if (!knot) return;
    const home = this.discs[knot.disc] as Group;
    if (this.knot.parent !== home) home.add(this.knot);
    this.knot.position.x = knot.u;
    this.knot.position.y = knot.v;
    this.knot.rotation.z = -home.rotation.z;
    this.knot.scale.setScalar(1 + 0.07 * Math.sin(time * 5));
  }
}

/** Frees everything below `root`. Shared parts are freed more than once, which is harmless. */
export function free(root: Group | import("three").Scene): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    (o.geometry as BufferGeometry).dispose();
    if (o instanceof InstancedMesh) o.dispose();
    for (const material of [o.material].flat() as (Material & { map?: { dispose(): void } | null })[]) {
      material.map?.dispose();
      material.dispose();
    }
  });
}
