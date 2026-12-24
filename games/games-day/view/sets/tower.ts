import { type GameEvent, mix, seatLook } from "@gamerr/kit";
import {
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";
import type { State } from "../../sim/index.ts";
import { RULES } from "../../sim/rules.ts";
import { draught, type Tower } from "../../sim/tower.ts";
import { merge, move, part, TIN, turnX } from "../model.ts";
import { Bits } from "../particles.ts";
import { burstPrint } from "../print.ts";
import { TALL } from "../toy.ts";
import { bench, enamel, sheet, shelf, stands } from "../world.ts";
import { type Crew, type EventSet, mark, type Shot } from "./set.ts";

const GAP = 4.3;
export const TIN_HIGH = 0.62;
const LIFT = 0.5;

/** Everyone on one stage, each with a tower of tins on the head. */
export class TowerSet implements EventSet {
  readonly group = new Group();
  readonly reach = 24;
  private readonly crew: Crew;
  private readonly tins: InstancedMesh;
  private readonly loose: Bits;
  private readonly flags: Mesh[] = [];
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly turn = new Quaternion();
  private readonly lay = new Quaternion();
  private readonly tilt = new Euler();
  private readonly one = new Vector3(1, 1, 1);
  private readonly tone = new Color();
  private readonly count: number;
  private readonly dropped = new Map<number, number>();
  private high = 6;

  constructor(crew: Crew, contest: Tower) {
    this.crew = crew;
    this.count = contest.stackers.length;
    const floor = sheet(burstPrint("#1a494d", "#22595b"), this.count * GAP + 12, 13);
    const back = stands(this.count * GAP + 60, crew.text);
    back.position.z = -8.5;
    this.group.add(bench(150, 110), floor, back, shelf(110, -17, crew.text));
    const can = merge([
      part(new CylinderGeometry(0.62, 0.62, TIN_HIGH - 0.1, 20), "#ffffff", move(0, TIN_HIGH / 2, 0)),
      part(new CylinderGeometry(0.632, 0.632, 0.14, 20, 1, true), TIN.cream, move(0, TIN_HIGH / 2, 0)),
      part(new TorusGeometry(0.61, 0.045, 5, 20), "#b9bdba", turnX(Math.PI / 2), move(0, 0.05, 0)),
      part(new TorusGeometry(0.61, 0.045, 5, 20), "#b9bdba", turnX(Math.PI / 2), move(0, TIN_HIGH - 0.04, 0)),
    ]);
    const metal = enamel();
    this.tins = new InstancedMesh(can, metal, this.count * RULES.tower.most);
    this.tins.castShadow = true;
    this.tins.receiveShadow = true;
    this.tins.frustumCulled = false;
    for (let i = 0; i < this.tins.count; i++) this.tins.setColorAt(i, this.tone.set("#fff"));
    this.loose = new Bits(can.clone(), 48, enamel() as never);
    this.loose.mesh.castShadow = true;
    this.group.add(this.tins, this.loose.mesh);
    // Pennants show the draught before it pushes hard.
    for (const side of [-1, 1]) {
      const x = side * ((this.count * GAP) / 2 + 3.6);
      const pole = new Mesh(part(new CylinderGeometry(0.1, 0.13, 7, 10), TIN.brass, move(x, 3.5, -2)), metal);
      pole.castShadow = true;
      const flag = new Mesh(
        new PlaneGeometry(2.6, 1.1, 8, 1).translate(1.3, 0, 0),
        new MeshStandardMaterial({ color: "#d9502f", side: DoubleSide, roughness: 0.6 }),
      );
      flag.position.set(x, 6.3, -2);
      flag.castShadow = true;
      this.flags.push(flag);
      this.group.add(pole, flag);
    }
  }

  private x(place: number): number {
    return (place - (this.count - 1) / 2) * GAP;
  }

  update(state: Readonly<State>, dt: number, ahead: number, time: number): void {
    const c = state.contest;
    if (c.kind !== "tower") return;
    const run = state.phase === "play" ? ahead : 0;
    let n = 0;
    let tallest = 4;
    for (const t of c.stackers) {
      const toy = this.crew.toys.get(t.seat);
      if (!toy) continue;
      const x = this.x(t.place);
      const demo = state.phase === "intro";
      const lean = demo ? Math.sin(time * 2 + t.place) * 0.16 : t.lean + t.turn * run;
      const tins = demo ? 3 : t.tins;
      const player = state.players.find((p) => p.seat === t.seat);
      toy.root.position.set(x, 0.02, 0);
      toy.root.rotation.y = 0;
      toy.charge(1);
      toy.wind(1 + Math.abs(t.turn) * 12, dt);
      let top = TALL;
      if (t.down > 0) {
        toy.trip(time);
        toy.frame.rotation.x = 0.3;
      } else {
        toy.idle(time, player?.hop);
        // The whole toy works to stay under its tower.
        toy.frame.rotation.z = -lean * 0.5;
        toy.armL.rotation.set(0, 0, 2.55 - lean);
        toy.armR.rotation.set(0, 0, -2.55 - lean);
        toy.legL.rotation.z = 0.12;
        toy.legR.rotation.z = -0.12;
        const drop = Math.max(0, (this.dropped.get(t.seat) ?? 0) - dt);
        this.dropped.set(t.seat, drop);
        this.at.set(x - Math.sin(toy.frame.rotation.z) * TALL, TALL * 0.98 + toy.frame.position.y, 0);
        const color = seatLook(t.seat).color;
        for (let i = 0; i < tins && n < this.tins.count; i++) {
          // It bends like a rod: the higher, the further out.
          const a = lean * (0.55 + (0.75 * i) / Math.max(3, tins));
          const last = i === tins - 1;
          this.tilt.set(0, mix(t.seat, i) * 6, 0);
          this.turn.setFromEuler(this.tilt);
          this.tilt.set(0, 0, -a);
          this.lay.setFromEuler(this.tilt).multiply(this.turn);
          if (last && drop > 0) this.at.y += drop * drop * 40 * LIFT;
          this.tins.setMatrixAt(n, this.matrix.compose(this.at, this.lay, this.one));
          this.tins.setColorAt(n++, this.tone.set(i % 2 === 0 ? color : TIN.slate));
          this.at.x += Math.sin(a) * TIN_HIGH;
          this.at.y += Math.cos(a) * TIN_HIGH;
        }
        top = this.at.y;
      }
      tallest = Math.max(tallest, tins);
      mark(toy, this.at.x * (t.down > 0 ? 0 : 1) + (t.down > 0 ? x : 0), top + 0.75, 0, 1.05);
    }
    this.matrix.makeScale(0, 0, 0);
    for (; n < this.tins.count; n++) this.tins.setMatrixAt(n, this.matrix);
    this.tins.instanceMatrix.needsUpdate = true;
    if (this.tins.instanceColor) this.tins.instanceColor.needsUpdate = true;
    this.loose.update(dt);
    this.high += (TALL + tallest * TIN_HIGH - this.high) * Math.min(1, dt * 1.6);
    const air = state.phase === "play" ? draught(c) : 0.2;
    for (const flag of this.flags) {
      flag.rotation.y = air >= 0 ? 0 : Math.PI;
      flag.scale.x = 0.25 + Math.abs(air) * 0.75;
      flag.rotation.z = -0.9 * (1 - Math.min(1, Math.abs(air) * 1.6)) + Math.sin(time * 9) * 0.07 * Math.abs(air);
    }
  }

  react(event: GameEvent, state: Readonly<State>): void {
    const c = state.contest;
    const { audio, sparks } = this.crew;
    const t = c.kind === "tower" ? c.stackers.find((q) => q.seat === event.seat) : undefined;
    if (!t) return;
    const x = this.x(t.place);
    const pitch = 1 + t.place * 0.02;
    switch (event.type) {
      case "tin":
        this.dropped.set(t.seat, 0.2);
        // Each tin sounds a step higher than the one below it.
        audio.tone({ freq: 392 * 2 ** (t.tins / 12) * pitch, time: 0.14, wave: "square", gain: 0.1 });
        audio.noise({ time: 0.05, from: 3000, gain: 0.12 });
        break;
      case "stood":
        audio.tone({ freq: 784 * 2 ** (t.tins / 12), time: 0.2, gain: 0.07 });
        sparks.burst(
          this.crew.toys.get(t.seat)?.marker.position.x ?? x,
          TALL + t.tins * TIN_HIGH,
          0,
          ["#fff0c0", TIN.brass],
          7,
          3.5,
          0.24,
          0.5,
        );
        break;
      case "crash": {
        const side = event.x ?? 1;
        const color = seatLook(t.seat).color;
        for (let i = 0; i < t.tins; i++) {
          const y = TALL + i * TIN_HIGH;
          this.loose.add(
            x + side * (0.4 + i * 0.3),
            y,
            0,
            side * (1.5 + i * 0.5) + Math.random(),
            1.5,
            Math.random() * 4 - 1,
            i % 2 === 0 ? color : TIN.slate,
            1,
            1.5,
            22,
          );
          if (i < 9) {
            const delay = 0.12 + i * 0.05;
            audio.noise({ time: 0.12, from: 1500 + Math.random() * 2600, to: 800, sharpness: 5, gain: 0.16, delay });
          }
        }
        this.crew.shake(0.1 + (event.power ?? 0) * 0.3);
        break;
      }
    }
  }

  frame(_: Readonly<State>, shot: Shot): void {
    // The picture grows with the tallest tower, and always holds the whole row.
    const row = (this.count * GAP + 5) / 1.78;
    const tall = Math.max(row, this.high + 5.2, 11);
    const far = tall / (2 * Math.tan((15 * Math.PI) / 180));
    shot.look.set(0, tall * 0.44, 0);
    shot.eye.set(0, tall * 0.44 + 3.4, far);
    shot.fov = 31;
  }
}
