import { type GameEvent, seatLook } from "@gamerr/kit";
import {
  CircleGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  TorusGeometry,
} from "three";
import type { State } from "../../sim/index.ts";
import { RULES } from "../../sim/rules.ts";
import { type Stones, stand, worth } from "../../sim/stones.ts";
import { badge, merge, move, part, TIN, turnX } from "../model.ts";
import { burstPrint, ringPrint } from "../print.ts";
import { TALL } from "../toy.ts";
import { bench, enamel, sheet, shelf, stands } from "../world.ts";
import { type Crew, type EventSet, mark, type Shot } from "./set.ts";

const R = RULES.stones;

/** A round tray with rings on it. Everyone stands on the near side. */
export class StonesSet implements EventSet {
  readonly group = new Group();
  readonly reach = 27;
  private readonly crew: Crew;
  private readonly stones = new Map<number, InstancedMesh>();
  private readonly glow: InstancedMesh;
  private readonly matrix = new Matrix4();
  private readonly hidden = new Matrix4().makeScale(0, 0, 0);
  private thrown = new Map<number, number>();

  constructor(crew: Crew, contest: Stones) {
    this.crew = crew;
    const floor = sheet(burstPrint("#1a494d", "#1f5557"), 74, 62);
    floor.position.set(0, -0.14, -2);
    const tray = new Mesh(
      new CircleGeometry(R.edge, 72).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({ map: ringPrint(R.edge, R.rings), roughness: 0.24, metalness: 0.2 }),
    );
    tray.receiveShadow = true;
    const lip = new Mesh(part(new TorusGeometry(R.edge, 0.24, 10, 96), TIN.brass, turnX(Math.PI / 2)), enamel());
    lip.castShadow = true;
    const back = stands(96, crew.text);
    back.position.z = -R.edge - 4;
    this.group.add(bench(170, 130), floor, tray, lip, back, shelf(120, -R.edge - 12, crew.text));
    const metal = enamel();
    for (const seat of contest.seats) {
      const mesh = new InstancedMesh(stone(seat), metal, R.ends);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.stones.set(seat, mesh);
      this.group.add(mesh);
    }
    // A light ring under every stone that counts now.
    this.glow = new InstancedMesh(
      new RingGeometry(R.radius + 0.06, R.radius + 0.24, 32).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: "#ffe9a8" }),
      contest.seats.length * R.ends,
    );
    this.glow.frustumCulled = false;
    this.group.add(this.glow);
  }

  update(state: Readonly<State>, dt: number, ahead: number, time: number): void {
    const c = state.contest;
    if (c.kind !== "stones") return;
    const run = state.phase === "play" ? ahead : 0;
    const { hidden } = this;
    let lit = 0;
    for (const [seat, mesh] of this.stones) {
      let n = 0;
      for (const s of c.stones) {
        if (s.seat !== seat) continue;
        const x = s.x + s.vx * run;
        const z = s.z + s.vz * run;
        mesh.setMatrixAt(n++, this.matrix.makeTranslation(x, 0.02, z));
        if (worth(s) > 0) this.glow.setMatrixAt(lit++, this.matrix.makeTranslation(x, 0.03, z));
      }
      // The stone in front of a toy that has yet to flick.
      if (!c.thrown.includes(seat) && !c.settling && n < R.ends && state.phase !== "table") {
        const at = stand(c, seat);
        mesh.setMatrixAt(n++, this.matrix.makeTranslation(at.x, 0.02, at.z));
      }
      for (; n < R.ends; n++) mesh.setMatrixAt(n, hidden);
      mesh.instanceMatrix.needsUpdate = true;
      this.toy(state, c, seat, dt, time);
    }
    for (; lit < this.glow.count; lit++) this.glow.setMatrixAt(lit, hidden);
    this.glow.instanceMatrix.needsUpdate = true;
  }

  private toy(state: Readonly<State>, c: Stones, seat: number, dt: number, time: number): void {
    const toy = this.crew.toys.get(seat);
    if (!toy) return;
    const at = stand(c, seat);
    const away = 1 + 1.9 / R.distance;
    // Between two ends the toys walk to their new places.
    const k = Math.min(1, dt * 7);
    const p = toy.root.position;
    const gx = at.x * away;
    const gz = at.z * away;
    const jump = Math.hypot(gx - p.x, gz - p.z);
    if (state.phase === "intro" && jump > 8) p.set(gx, 0, gz);
    p.x += (gx - p.x) * k;
    p.z += (gz - p.z) * k;
    p.y = 0.02;
    toy.root.rotation.y = Math.PI - at.facing;
    toy.charge(1);
    toy.wind(1.5, dt);
    const since = (this.thrown.get(seat) ?? 9) + dt;
    this.thrown.set(seat, since);
    const demo = state.phase === "intro" ? (time + seat * 0.3) % 1.8 : since;
    if (jump > 0.6) toy.jog(7, dt);
    else {
      toy.idle(time, state.players.find((q) => q.seat === seat)?.hop);
      if (demo < 0.5) {
        const push = Math.sin((demo / 0.5) * Math.PI);
        toy.armR.rotation.x = -1.9 * push;
        toy.frame.rotation.x = 0.35 * push;
      }
    }
    mark(toy, p.x, TALL + 0.85, p.z, 1.1);
  }

  react(event: GameEvent): void {
    const { audio, sparks } = this.crew;
    const power = event.power ?? 0.5;
    const x = event.x ?? 0;
    const z = event.z ?? 0;
    const pan = Math.max(-0.7, Math.min(0.7, x / 18));
    switch (event.type) {
      case "slide":
        this.thrown.set(event.seat as number, 0);
        audio.noise({ time: 0.9, from: 1500, to: 500, sharpness: 1.5, gain: 0.05 + power * 0.08, pan });
        break;
      case "clack":
        audio.tone({
          freq: 1500 + Math.random() * 500,
          to: 900,
          time: 0.07,
          wave: "square",
          gain: 0.05 + power * 0.16,
          pan,
        });
        audio.noise({ time: 0.08, from: 2600, to: 900, gain: 0.08 + power * 0.2, pan });
        sparks.burst(x, 0.6, z, ["#fff0c0", TIN.brass], 3 + Math.round(power * 10), 4 + power * 4, 0.24, 0.45);
        this.crew.shake(power * 0.12);
        break;
      case "off":
        audio.noise({ time: 0.3, from: 900, to: 200, gain: 0.2, pan });
        sparks.burst(x, 0.4, z, [seatLook(event.seat as number).color], 10, 5, 0.3, 0.6);
        break;
      case "end":
        audio.tone({ freq: 660, time: 0.12, gain: 0.12 });
        audio.tone({ freq: 990, time: 0.16, gain: 0.12, delay: 0.1 });
        break;
    }
  }

  frame(_: Readonly<State>, shot: Shot): void {
    shot.look.set(0, 0, 6.6);
    shot.eye.set(0, 27, 31);
    shot.fov = 43;
  }
}

/** A tin puck with a rolled edge and the player's shape on top. */
function stone(seat: number) {
  const { color, ink } = seatLook(seat);
  const r = R.radius;
  return merge([
    part(new CylinderGeometry(r * 0.96, r, 0.42, 32), TIN.slate, move(0, 0.21, 0)),
    part(new TorusGeometry(r * 0.94, 0.07, 8, 32), TIN.cream, turnX(Math.PI / 2), move(0, 0.42, 0)),
    part(new CircleGeometry(r * 0.92, 32), color, turnX(-Math.PI / 2), move(0, 0.45, 0)),
    part(badge(seat, r * 0.56), ink, turnX(-Math.PI / 2), move(0, 0.47, 0)),
  ]);
}
