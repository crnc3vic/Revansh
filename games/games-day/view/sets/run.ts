import { damp, type GameEvent, lerp, seatLook } from "@gamerr/kit";
import {
  BoxGeometry,
  type BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import { type Chase, type Chaser, height } from "../../sim/chase.ts";
import { beat, type Dash } from "../../sim/dash.ts";
import type { State } from "../../sim/index.ts";
import { RULES } from "../../sim/rules.ts";
import { merge, move, part, TIN, turnX } from "../model.ts";
import { fitFont, numbers, print, trackPrint } from "../print.ts";
import { TALL, type Toy } from "../toy.ts";
import { bench, enamel, sheet, shelf, stands } from "../world.ts";
import { type Crew, type EventSet, mark, type Shot } from "./set.ts";

const LANE = 2.2;
const SIDE = 5;
const BEFORE = 16;
const AFTER = 22;

/** The straight track for the Tin Dash and the Chase. The camera runs along with the field. */
export class RunSet implements EventSet {
  readonly group = new Group();
  readonly reach = 26;
  private readonly crew: Crew;
  private readonly lanes: number;
  private readonly length: number;
  private readonly gates: Gates | null;
  private middle = 4;
  private span = 24;
  private tripped = new Map<number, number>();
  private blown = 0;

  constructor(crew: Crew, contest: Dash | Chase) {
    this.crew = crew;
    const chase = contest.kind === "chase";
    this.lanes = chase ? contest.chasers.length : contest.runners.length;
    this.length = chase ? contest.length : RULES.dash.length;
    const wide = this.length + BEFORE + AFTER;
    const deep = this.lanes * LANE + SIDE;
    const map = trackPrint(this.lanes, SIDE / LANE);
    map.repeat.set(wide / 10, 1);
    const track = sheet(map, wide, deep);
    track.position.x = this.length / 2 + (AFTER - BEFORE) / 2;
    const table = bench(wide + 90, 120);
    table.position.x = track.position.x;
    const seats = stands(wide + 30, crew.text);
    seats.position.set(track.position.x, 0, -deep / 2 - 1.6);
    const tins = shelf(wide + 70, -deep / 2 - 10, crew.text);
    tins.position.x = track.position.x;
    this.group.add(table, track, seats, tins, this.line(), this.signs(deep), this.arch(deep));
    this.gates = chase ? new Gates(contest, (lane) => this.z(lane)) : null;
    if (this.gates) this.group.add(this.gates.group);
  }

  update(state: Readonly<State>, dt: number, ahead: number, time: number): void {
    const c = state.contest;
    if (c.kind !== "dash" && c.kind !== "chase") return;
    const run = state.phase === "play" ? ahead : 0;
    const field = c.kind === "dash" ? c.runners : c.chasers;
    let front = 0;
    let back = this.length;
    for (const r of field) {
      front = Math.max(front, Math.min(r.x, this.length + 2));
      back = Math.min(back, r.x);
    }
    // Follow the leaders. A toy that is far behind leaves the picture, but its marker stays.
    const far = Math.min(front - back, 23);
    this.span += (Math.max(24, far + 13) - this.span) * damp(2, dt);
    const goal = front - far / 2 + (c.kind === "chase" ? 2.5 : 1);
    this.middle += (Math.max(goal, 5) - this.middle) * damp(state.phase === "play" ? 6 : 3, dt);
    const left = this.middle - this.span / 2 + 1.4;

    for (const r of field) {
      const toy = this.crew.toys.get(r.seat);
      if (!toy) continue;
      const x = r.x + r.v * run;
      const z = this.z(r.lane);
      toy.root.position.set(x, 0.02, z);
      toy.root.rotation.y = Math.PI / 2;
      if ("foot" in r) this.dash(toy, r, state, dt, time);
      else this.chase(toy, r, dt, time, state);
      mark(toy, Math.max(x, left), TALL + 0.55 + toy.frame.position.y * 0.6, z, 0.72);
    }
    this.gates?.update(dt);
  }

  frame(state: Readonly<State>, shot: Shot): void {
    const near = this.span / 24;
    shot.look.set(this.middle, 1.1, 0);
    // In the Chase the camera looks ahead, so that the next obstacle shows its front.
    const behind = state.contest.kind === "chase" ? -7 : 1.5;
    shot.eye.set(this.middle + behind, 14.5 * near + this.lanes * 0.3, 21 * near + this.lanes * 0.45);
    shot.fov = 34;
  }

  react(event: GameEvent, state: Readonly<State>): void {
    const { audio, sparks, toys } = this.crew;
    const at = toys.get(event.seat ?? -1)?.root.position;
    const pitch = 1 + (event.seat ?? 0) * 0.05;
    const power = event.power ?? 0.5;
    switch (event.type) {
      case "gun":
        this.crew.say(this.crew.text.go, 0.7);
        audio.noise({ time: 0.16, from: 2400, to: 300, gain: 0.4 });
        break;
      case "release":
        if (at) sparks.burst(at.x, 0.3, at.z, [TIN.cream], 6, 3, 0.18, 0.4);
        audio.tone({ freq: 520 * pitch, to: 880 * pitch, time: 0.12, wave: "square", gain: 0.08 });
        break;
      case "tread":
        audio.tone({
          freq: (power > 0.8 ? 1150 : 620) * pitch * (0.97 + Math.random() * 0.06),
          time: 0.045,
          gain: 0.03 + power * 0.05,
        });
        if (at && power > 0.85) sparks.burst(at.x - 0.3, 0.2, at.z, [TIN.brass, "#fff0c0"], 3, 2.4, 0.16, 0.32);
        break;
      case "trip":
        audio.noise({ time: 0.09, from: 900, to: 400, gain: 0.12 });
        this.tripped.set(event.seat as number, 0.25);
        break;
      case "jump":
        audio.tone({ freq: 300 * pitch, to: 640 * pitch, time: 0.13, gain: 0.09 });
        break;
      case "duck":
        audio.noise({ time: 0.14, from: 1500, to: 500, gain: 0.07 });
        break;
      case "clean":
        audio.tone({ freq: 1320 * pitch, to: 1760 * pitch, time: 0.1, gain: 0.09 });
        if (at) sparks.burst(at.x, 0.8, at.z, [seatLook(event.seat as number).color, "#fff0c0"], 7, 4, 0.22, 0.45);
        break;
      case "knock": {
        audio.noise({ time: 0.2, from: 3200, to: 700, sharpness: 3, gain: 0.26 });
        audio.tone({ freq: 240, to: 110, time: 0.18, wave: "square", gain: 0.1 });
        if (at) sparks.burst(at.x, 1, at.z, [TIN.cream, TIN.brick], 10, 5, 0.26, 0.6);
        const c = state.contest;
        const who = c.kind === "chase" ? c.chasers.find((q) => q.seat === event.seat) : null;
        if (who) this.gates?.knock(who.lane, who.knocked.at(-1) as number);
        break;
      }
      case "home":
      case "finish":
        if (power === 1) {
          this.crew.say(this.crew.name(event.seat as number), 2);
          this.crew.shake(event.type === "finish" ? 0.5 : 0.2);
          for (const [i, freq] of [523, 659, 784, 1047].entries())
            audio.tone({ freq, time: 0.4, wave: "square", gain: 0.13, delay: i * 0.08 });
        } else audio.tone({ freq: 740 * pitch, time: 0.2, gain: 0.12 });
        if (at)
          sparks.burst(
            at.x,
            1.6,
            at.z,
            [seatLook(event.seat as number).color, TIN.cream, TIN.brass],
            power === 1 ? 54 : 14,
            8,
            0.32,
            1.2,
          );
        break;
    }
  }

  private z(lane: number): number {
    return (lane - (this.lanes - 1) / 2) * LANE;
  }

  private dash(toy: Toy, r: Dash["runners"][number], state: Readonly<State>, dt: number, time: number): void {
    const c = state.contest as Dash;
    const trip = (this.tripped.get(r.seat) ?? 0) - dt;
    this.tripped.set(r.seat, trip);
    if (state.phase !== "play" || c.clock < 0) {
      // Shows the rhythm before it counts.
      const t = time / RULES.dash.slowBeat;
      const player = state.players.find((p) => p.seat === r.seat);
      if (state.phase === "intro") {
        toy.run(t, 0.35);
        toy.charge(0.45 + (t % 1) * 0.55);
        if (player && player.hop > 0) toy.hop(1 - player.hop / 0.4);
      } else {
        toy.idle(time, player?.hop);
        toy.charge(1);
        // Down on the marks.
        if (state.phase === "play") toy.frame.rotation.x = 0.35;
      }
      toy.wind(1, dt);
      return;
    }
    toy.wind(2 + r.v * 2, dt);
    if (r.home !== null || c.rest > 0) {
      if (r.v > 1) toy.jog(r.v, dt);
      else toy.idle(time);
      toy.charge(1);
      return;
    }
    const full = Math.min(1, r.since / beat(r.v));
    if (trip > 0) toy.trip(time);
    else if (r.foot === 0) toy.idle(time);
    else toy.run(r.steps + full, Math.min(1, r.v / 8));
    toy.charge(r.foot === 0 ? 1 : 0.45 + full * 0.55);
  }

  private chase(toy: Toy, c: Chaser, dt: number, time: number, state: Readonly<State>): void {
    toy.charge(1);
    toy.wind(1 + c.v * 1.5, dt);
    const player = state.players.find((p) => p.seat === c.seat);
    if (state.phase === "intro") {
      // Half of the field shows a jump, the other half a duck.
      const t = (time + c.lane * 0.37) % 1.6;
      if (player && player.hop > 0) toy.idle(time, player.hop);
      else if (t < 0.62 && c.lane % 2 === 0) toy.leap(t / 0.62, 5.6 * (t / 0.62) * (1 - t / 0.62));
      else if (t < 0.6) toy.slide();
      else toy.idle(time);
      return;
    }
    if (c.stumble > 0) toy.trip(time);
    else if (c.air !== null) toy.leap(c.air / RULES.chase.airSeconds, height(c));
    else if (c.duck !== null) toy.slide();
    else if (c.v > 0.6) toy.jog(c.v, dt);
    else toy.idle(time, player?.hop);
    if (c.boost > 0) {
      this.blown += dt;
      if (this.blown > 0.035) {
        this.blown = 0;
        const { x, z } = toy.root.position;
        this.crew.sparks.add(
          x - 0.7,
          0.5 + Math.random(),
          z,
          -3,
          Math.random(),
          0,
          seatLook(c.seat).color,
          0.26,
          0.4,
          2,
        );
      }
    }
  }

  /** The start and the finish, both printed as squares. */
  private line(): InstancedMesh {
    const across = this.lanes * 2;
    const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mesh = new InstancedMesh(flat, new MeshBasicMaterial(), across * 3);
    const at = new Matrix4();
    const spot = new Vector3();
    let n = 0;
    for (let i = 0; i < across; i++) {
      const z = (i - (across - 1) / 2) * (LANE / 2);
      for (let row = 0; row < 2; row++) {
        spot.set(this.length + 0.5 + row * (LANE / 2), 0.03, z);
        at.makeScale(LANE / 2, 1, LANE / 2).setPosition(spot);
        mesh.setMatrixAt(n, at);
        mesh.setColorAt(n++, tone((i + row) % 2 === 0 ? TIN.cream : TIN.night));
      }
      at.makeScale(0.22, 1, LANE / 2).setPosition(0.7, 0.03, z);
      mesh.setMatrixAt(n, at);
      mesh.setColorAt(n++, tone(TIN.cream));
    }
    return mesh;
  }

  /** Distances, printed on the near border. */
  private signs(deep: number): Mesh {
    const step = this.length > 100 ? 20 : 10;
    const labels = Array.from({ length: Math.floor((this.length - 5) / step) }, (_, i) => String((i + 1) * step));
    const parts = labels.map((_, i) => {
      const plane = new PlaneGeometry(2.5, 1.5).rotateX(-Math.PI / 2).translate((i + 1) * step, 0.02, deep / 2 - 0.95);
      const uv = plane.getAttribute("uv") as BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / labels.length);
      return plane as BufferGeometry;
    });
    return new Mesh(
      merge(parts),
      new MeshBasicMaterial({ map: numbers(labels), transparent: true, depthWrite: false }),
    );
  }

  private arch(deep: number): Group {
    const group = new Group();
    const tall = 6.4;
    const w = deep - 1.4;
    const frame = new Mesh(
      merge([
        part(new CylinderGeometry(0.2, 0.26, tall, 14), TIN.brass, move(0, tall / 2, -w / 2)),
        part(new CylinderGeometry(0.2, 0.26, tall, 14), TIN.brass, move(0, tall / 2, w / 2)),
        part(new BoxGeometry(0.3, 0.2, w), TIN.brass, move(0, tall, 0)),
      ]),
      enamel(),
    );
    frame.castShadow = true;
    // Seen from the side, so the word hangs on a flag that faces the camera.
    const map = print(512, 160, (pen) => {
      pen.fillStyle = TIN.brick;
      pen.fillRect(0, 0, 512, 160);
      pen.strokeStyle = TIN.cream;
      pen.lineWidth = 12;
      pen.strokeRect(12, 12, 488, 136);
      pen.fillStyle = TIN.cream;
      fitFont(pen, "900", 100, this.crew.text.finish, 440);
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(this.crew.text.finish, 256, 86);
    });
    const flag = new Mesh(new PlaneGeometry(5.4, 1.7), new MeshBasicMaterial({ map }));
    flag.position.set(2.75, tall - 0.9, -w / 2);
    group.add(frame, flag);
    group.position.x = this.length + 0.9;
    return group;
  }
}

const paint = new Color();
const tone = (color: string) => paint.set(color);

/** Every hurdle and bar of the course, once for each lane. Knocked ones fall over. */
class Gates {
  readonly group = new Group();
  private readonly meshes: Record<"hurdle" | "bar", InstancedMesh>;
  private readonly slot = new Map<string, { mesh: InstancedMesh; index: number; x: number; z: number }>();
  private readonly falling = new Map<string, number>();
  private readonly lanes: number;
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly one = new Vector3(1, 1, 1);
  private readonly turn = new Quaternion();
  private readonly tilt = new Euler();

  constructor(chase: Chase, z: (lane: number) => number) {
    this.lanes = chase.chasers.length;
    const metal = enamel();
    const post = (x: number, tall: number, at: number) =>
      part(new CylinderGeometry(0.055, 0.055, tall, 8), TIN.brass, move(x, tall / 2, at));
    const half = LANE / 2 - 0.2;
    const hurdle = merge([
      post(0, 0.95, half),
      post(0, 0.95, -half),
      part(new BoxGeometry(0.5, 0.06, 0.1), TIN.dark, move(-0.15, 0.03, half)),
      part(new BoxGeometry(0.5, 0.06, 0.1), TIN.dark, move(-0.15, 0.03, -half)),
      ...[-2, -1, 0, 1, 2].map((i) =>
        part(
          new BoxGeometry(0.1, 0.32, (half * 2) / 5),
          i % 2 === 0 ? TIN.cream : "#d9502f",
          move(0, 0.84, (i * half * 2) / 5),
        ),
      ),
    ]);
    const bar = merge([
      post(0, 2.7, half),
      post(0, 2.7, -half),
      part(new CylinderGeometry(0.07, 0.07, half * 2, 8), TIN.brass, turnX(Math.PI / 2), move(0, 2.7, 0)),
      ...[-2, -1, 0, 1, 2].map((i) =>
        part(
          new BoxGeometry(0.12, 0.95, (half * 2) / 5),
          i % 2 === 0 ? "#f0b93c" : TIN.night,
          move(0, 1.95, (i * half * 2) / 5),
        ),
      ),
      part(new BoxGeometry(0.14, 0.1, half * 2), TIN.cream, move(0, 1.45, 0)),
    ]);
    const count = (kind: string) => chase.course.filter((o) => o.kind === kind).length * this.lanes;
    this.meshes = {
      hurdle: new InstancedMesh(hurdle, metal, count("hurdle")),
      bar: new InstancedMesh(bar, metal, count("bar")),
    };
    const next = { hurdle: 0, bar: 0 };
    for (const [i, o] of chase.course.entries()) {
      for (let lane = 0; lane < this.lanes; lane++) {
        const mesh = this.meshes[o.kind];
        const index = next[o.kind]++;
        mesh.setMatrixAt(index, this.matrix.makeTranslation(o.x, 0, z(lane)));
        this.slot.set(`${lane}:${i}`, { mesh, index, x: o.x, z: z(lane) });
      }
    }
    for (const mesh of Object.values(this.meshes)) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  knock(lane: number, obstacle: number): void {
    this.falling.set(`${lane}:${obstacle}`, 0);
  }

  update(dt: number): void {
    for (const [key, t] of this.falling) {
      const slot = this.slot.get(key);
      const now = Math.min(1, t + dt * 3.2);
      if (slot) {
        this.tilt.z = -lerp(0, Math.PI / 2 - 0.05, now * now);
        this.turn.setFromEuler(this.tilt);
        slot.mesh.setMatrixAt(slot.index, this.matrix.compose(this.at.set(slot.x, 0.04, slot.z), this.turn, this.one));
        slot.mesh.instanceMatrix.needsUpdate = true;
      }
      if (now === 1) this.falling.delete(key);
      else this.falling.set(key, now);
    }
  }
}
