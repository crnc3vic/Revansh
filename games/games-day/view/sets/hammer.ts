import { angleTo, type GameEvent, lerp, seatLook } from "@gamerr/kit";
import {
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import type { Hammer, Thrower } from "../../sim/hammer.ts";
import type { State } from "../../sim/index.ts";
import { RULES } from "../../sim/rules.ts";
import { badge, merge, move, part, TIN, turnX } from "../model.ts";
import { fieldPrint } from "../print.ts";
import { TALL } from "../toy.ts";
import { bench, enamel, sheet, shelf, stands } from "../world.ts";
import { type Crew, type EventSet, mark, type Shot } from "./set.ts";

const DEEP = 54;
const NEAR = 6;
const WIDE = 58;
const ARM = 1.75;

interface Gear {
  ball: Mesh;
  wire: Mesh;
  wedge: Mesh<CircleGeometry, MeshBasicMaterial>;
  flag: Mesh;
  shown: number;
}

/** The throwing field. The simulation's +z points up the field, which is -z in the picture. */
export class HammerSet implements EventSet {
  readonly group = new Group();
  readonly reach = 40;
  private readonly crew: Crew;
  private readonly gear = new Map<number, Gear>();
  private readonly spot = new Vector3();
  private readonly hand = new Vector3();

  constructor(crew: Crew, contest: Hammer) {
    this.crew = crew;
    const field = sheet(fieldPrint(WIDE, DEEP, NEAR), WIDE, DEEP + NEAR);
    field.position.z = -(DEEP - NEAR) / 2;
    const back = stands(WIDE + 30, crew.text);
    back.position.z = -DEEP - 1.2;
    const table = bench(170, 150);
    table.position.z = -30;
    this.group.add(table, field, back, shelf(120, -DEEP - 9, crew.text));
    const metal = enamel();
    for (const side of [-1, 1]) {
      const wing = stands(44, crew.text);
      wing.rotation.y = -side * (Math.PI / 2);
      wing.position.set(side * (WIDE / 2 + 1.2), 0, -31);
      this.group.add(wing);
    }
    for (const t of contest.throwers) {
      const color = seatLook(t.seat).color;
      const ring = new Mesh(
        merge([
          part(new TorusGeometry(ARM + 0.35, 0.09, 8, 40), TIN.brass, turnX(Math.PI / 2), move(0, 0.05, 0)),
          part(new CircleGeometry(ARM + 0.35, 40), "#3d4d58", turnX(-Math.PI / 2), move(0, 0.03, 0)),
        ]),
        metal,
      );
      ring.position.x = t.x;
      ring.receiveShadow = true;
      // Lights up while a throw would fly well.
      const wedge = new Mesh(
        new CircleGeometry(4.6, 20, Math.PI / 2 - 0.42, 0.84).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color, transparent: true, opacity: 0.2, depthWrite: false }),
      );
      wedge.position.set(t.x, 0.05, 0);
      const ball = new Mesh(new SphereGeometry(0.36, 20, 14), metal.clone());
      ball.material.vertexColors = false;
      ball.material.color.set(color);
      ball.castShadow = true;
      const wire = new Mesh(
        new CylinderGeometry(0.035, 0.035, 1, 6).rotateX(Math.PI / 2),
        new MeshBasicMaterial({ color: TIN.cream }),
      );
      const flag = new Mesh(
        merge([
          part(new CylinderGeometry(0.07, 0.07, 3, 8), TIN.cream, move(0, 1.5, 0)),
          part(badge(t.seat, 1.05), seatLook(t.seat).ink, move(0, 3.4, 0)),
          part(badge(t.seat, 0.82), color, move(0, 3.4, 0.03)),
          part(new RingGeometry(0.3, 0.55, 20), color, turnX(-Math.PI / 2), move(0, 0.06, 0)),
        ]),
        new MeshBasicMaterial({ vertexColors: true }),
      );
      flag.visible = false;
      this.gear.set(t.seat, { ball, wire, wedge, flag, shown: 0 });
      this.group.add(ring, wedge, ball, wire, flag);
    }
  }

  update(state: Readonly<State>, dt: number, ahead: number, time: number): void {
    const c = state.contest;
    if (c.kind !== "hammer") return;
    for (const t of c.throwers) {
      const toy = this.crew.toys.get(t.seat);
      const gear = this.gear.get(t.seat);
      if (!toy || !gear) continue;
      const demo = state.phase === "intro";
      const spin = demo ? 2.4 : t.spin;
      const angle = demo ? time * 2.4 : t.angle + (t.mode === "spin" ? t.spin * ahead : 0);
      const turning = demo || t.mode === "spin";
      toy.root.position.set(t.x, 0.06, 0);
      toy.charge(1);
      toy.wind(turning ? spin * 2 : 1, dt);
      const player = state.players.find((p) => p.seat === t.seat);
      if (turning) {
        toy.rest();
        // Arms out towards the ball, leaning away from it.
        toy.root.rotation.y = angle + Math.PI / 2;
        toy.armL.rotation.set(-1.5, 0, -0.35);
        toy.armR.rotation.set(-1.5, 0, 0.35);
        toy.frame.rotation.x = -0.1 - spin * 0.018;
        if (player && player.hop > 0) toy.frame.position.y = 4 * (player.hop / 0.4) * (1 - player.hop / 0.4);
      } else {
        toy.root.rotation.y = Math.PI;
        if (t.mode === "dizzy") {
          toy.rest();
          toy.root.rotation.y = Math.PI + Math.sin(time * 5) * 0.8;
          toy.frame.rotation.z = Math.sin(time * 7) * 0.4;
          toy.frame.rotation.x = Math.cos(time * 7) * 0.3;
        } else if (t.mode === "fly") {
          toy.rest();
          toy.armL.rotation.set(-2.6, 0, 0.2);
          toy.armR.rotation.set(-2.6, 0, -0.2);
        } else toy.idle(time, player?.hop);
      }
      this.fly(t, gear, angle, turning, spin);
      const off = Math.abs(angleTo(0, angle));
      gear.wedge.material.opacity = turning && off < 0.45 ? 0.62 : 0.17;
      mark(toy, t.x, TALL + 1, 0, 1.1);
      if (t.best > 0) {
        gear.flag.visible = true;
        gear.shown += (1 - gear.shown) * Math.min(1, dt * 9);
        const sideways = Math.tan(t.bestAngle) * t.best;
        gear.flag.position.set(t.x - sideways, 0, -t.best);
        gear.flag.scale.setScalar(0.3 + gear.shown * 0.7);
      }
    }
  }

  private fly(t: Thrower, gear: Gear, angle: number, turning: boolean, spin: number): void {
    const { ball, wire } = gear;
    const f = t.flight;
    ball.visible = turning || f !== null || t.mode === "ready";
    wire.visible = turning;
    if (f) {
      const p = Math.min(1, f.time / f.total);
      const start = f.foul ? 0 : ARM;
      const d = lerp(start, f.distance, p);
      const high = f.foul ? 0 : f.distance * 0.2;
      ball.position.set(
        t.x + Math.cos(f.angle) * start * (1 - p) - Math.sin(f.angle) * d,
        1.2 * (1 - p) + 0.3 + high * 4 * p * (1 - p),
        -Math.cos(f.angle) * d,
      );
      if (!f.foul)
        this.crew.sparks.add(
          ball.position.x,
          ball.position.y,
          ball.position.z,
          0,
          0,
          0,
          seatLook(t.seat).color,
          0.34,
          0.45,
          0,
        );
      return;
    }
    if (!turning) {
      ball.position.set(t.x + 1, 0.36, 0.5);
      return;
    }
    const lift = 0.75 + (spin / RULES.hammer.fastSpin) * 0.75;
    ball.position.set(t.x + Math.cos(angle) * ARM, lift, -Math.sin(angle) * ARM);
    this.hand.set(t.x + Math.cos(angle) * 0.7, 1.15, -Math.sin(angle) * 0.7);
    wire.position.lerpVectors(this.hand, ball.position, 0.5);
    wire.scale.z = this.hand.distanceTo(ball.position);
    wire.lookAt(ball.position);
  }

  react(event: GameEvent): void {
    const { audio, sparks } = this.crew;
    const pitch = 1 + (event.seat ?? 0) * 0.05;
    const power = event.power ?? 0.5;
    const x = event.x ?? 0;
    const z = -(event.z ?? 0);
    const color = seatLook(event.seat ?? 0).color;
    switch (event.type) {
      case "spin":
        audio.tone({ freq: 160 * pitch, to: 260 * pitch, time: 0.35, wave: "sawtooth", gain: 0.05 });
        break;
      case "throw":
        audio.noise({ time: 0.4, from: 500, to: 2200 + power * 1500, sharpness: 2, gain: 0.1 + power * 0.16 });
        audio.tone({ freq: 330 * pitch, to: 720 * pitch, time: 0.22, gain: 0.09 });
        break;
      case "thud":
        audio.noise({ time: 0.16, from: 700, to: 180, gain: 0.3 });
        audio.tone({ freq: 190, to: 90, time: 0.2, gain: 0.2 });
        sparks.burst(x, 0.3, z, [TIN.cream, color], power === 1 ? 22 : 9, 6, 0.4, 0.7);
        this.crew.pop(this.crew.text.marks.throw(Number(event.text)), this.spot.set(x, 2.4, z), event.seat as number);
        if (power === 1) {
          const gear = this.gear.get(event.seat as number);
          if (gear) gear.shown = 0;
          audio.tone({ freq: 880 * pitch, to: 1180 * pitch, time: 0.18, gain: 0.1, delay: 0.08 });
          this.crew.shake(0.08);
        }
        break;
      case "cage":
        audio.noise({ time: 0.4, from: 3600, to: 1600, sharpness: 6, gain: 0.24 });
        sparks.burst(x, 0.8, z, [TIN.cream, "#8d9aa0"], 10, 5, 0.25, 0.5);
        this.crew.pop(this.crew.text.miss, this.spot.set(x, 2.8, z), event.seat as number);
        break;
      case "dizzy":
        audio.tone({ freq: 620, to: 180, time: 0.7, wave: "sine", gain: 0.14 });
        this.crew.pop(this.crew.text.dizzy, this.spot.set(x, 3.6, 0), event.seat as number);
        break;
    }
  }

  frame(state: Readonly<State>, shot: Shot): void {
    const wide = state.players.length * RULES.hammer.spacing;
    const back = Math.max(0, (wide - 24) / 16);
    shot.look.set(0, 0, -15.5 - back);
    shot.eye.set(0, 17 + back * 3, 17 + back * 5);
    shot.fov = 47;
  }
}
