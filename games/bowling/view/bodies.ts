import { clamp, damp, seatLook } from "@gamerr/kit";
import {
  BackSide,
  type BufferGeometry,
  CircleGeometry,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Quaternion,
  type Scene,
  SphereGeometry,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import type { Player } from "../sim/index.ts";
import { FLAT, type Pin } from "../sim/pins.ts";
import { PINS, RULES } from "../sim/rules.ts";
import { ORDER } from "./lane.ts";
import { ballTexture } from "./paint.ts";
import { merge, tint } from "./shapes.ts";

const MIRROR = new Matrix4().makeScale(1, -1, 1);
const MIRRORED = { side: BackSide, color: "#e8c79c", depthTest: false, depthWrite: false };
const SWEEP = 0.55;

/** A pin of our own: a slim waist, a round head and two coral bands. Its middle is at the origin. */
export function pinShape(low: boolean): BufferGeometry {
  const t = PINS.tall;
  const outline: [number, number][] = [
    [0.034, 0],
    [0.056, 0.09],
    [0.071, 0.24],
    [0.066, 0.4],
    [0.042, 0.56],
    [0.029, 0.68],
    [0.031, 0.77],
    [0.041, 0.87],
    [0.03, 0.96],
    [0, 1],
  ];
  const point = ([r, y]: [number, number]) => new Vector2(r, (y - 0.5) * t);
  const sides = low ? 8 : 12;
  const band = (from: number, to: number) =>
    tint(
      new LatheGeometry(
        [point(outline[from] as [number, number]), point(outline[to] as [number, number])],
        sides,
      ).scale(1.03, 1, 1.03),
      "#c8452c",
    );
  const body = new LatheGeometry(outline.map(point), sides);
  return merge([tint(body, "#fff3dc"), band(4, 5), band(5, 6)]);
}

/** A pin that the rules have forgotten, while the sweeper still pushes it away. */
interface Ghost {
  lane: number;
  pin: Pin;
  age: number;
}

/** All pins of all lanes in one draw call, and their mirror image in the boards in another. */
export class PinSet {
  private readonly mesh: InstancedMesh;
  private readonly mirror: InstancedMesh | null;
  private readonly seen: Pin[][];
  private ghosts: Ghost[] = [];
  private count = 0;
  private readonly matrix = new Matrix4();
  private readonly turned = new Matrix4();
  private readonly at = new Vector3();
  private readonly turn = new Quaternion();
  private readonly axis = new Vector3();
  private readonly one = new Vector3(1, 1, 1);
  private readonly plain = new Color("#ffffff");
  private readonly gold = new Color("#ffc84a");

  constructor(scene: Scene, lanes: number, low: boolean) {
    const shape = pinShape(low);
    const most = lanes * 20;
    this.mesh = new InstancedMesh(
      shape,
      new MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: "#777777" }),
      most,
    );
    this.mesh.castShadow = true;
    this.mirror = low
      ? null
      : new InstancedMesh(shape, new MeshBasicMaterial({ vertexColors: true, ...MIRRORED }), most);
    for (const mesh of [this.mesh, this.mirror]) {
      if (!mesh) continue;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      for (let i = 0; i < most; i++) mesh.setColorAt(i, this.plain);
      scene.add(mesh);
    }
    if (this.mirror) this.mirror.renderOrder = ORDER.mirror;
    this.seen = Array.from({ length: lanes }, () => []);
  }

  update(players: readonly Player[], lanes: readonly number[], gold: boolean, ahead: number, dt: number): void {
    this.count = 0;
    players.forEach((p, lane) => {
      const before = this.seen[lane] as Pin[];
      const fresh = p.stage === "aim" && p.ball === 0;
      for (const old of before)
        if (!old.gone && !p.pins.some((pin) => pin.spot === old.spot)) this.ghosts.push({ lane, pin: old, age: 0 });
      this.seen[lane] = p.pins.map((pin) => ({ ...pin }));
      // A new rack comes down from above.
      const full = p.frames.length === 0 ? RULES.openingClock : RULES.firstClock;
      const drop = fresh ? clamp(1 - (full - p.clock) / 0.4, 0, 1) ** 2 * 1.3 : 0;
      // From back to front, because the mirror image has no depth.
      for (const pin of [...p.pins].reverse())
        if (!pin.gone) this.place(pin, lanes[lane] as number, ahead, drop, 0, gold);
    });
    for (const ghost of this.ghosts) {
      ghost.age += dt;
      const share = clamp(ghost.age / SWEEP, 0, 1);
      this.place(ghost.pin, lanes[ghost.lane] as number, 0, 0, share * share * 2.4, gold);
    }
    this.ghosts = this.ghosts.filter((g) => g.age < SWEEP && g.pin.z + (g.age / SWEEP) ** 2 * 2.4 < PINS.pit + 0.3);
    for (const mesh of [this.mesh, this.mirror]) {
      if (!mesh) continue;
      mesh.count = this.count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private place(pin: Pin, lane: number, ahead: number, lift: number, back: number, gold: boolean): void {
    if (this.count >= this.mesh.instanceMatrix.count) return;
    const { tall, radius } = PINS;
    const falls = pin.tilt > 0;
    const speed = Math.hypot(pin.vx, pin.vz);
    // The simulation is flat. A pin that was hit hard hops in the picture only.
    const hop = falls && pin.tilt < FLAT ? Math.sin(pin.tilt * 2) * Math.min(0.5, speed * 0.09) : 0;
    const sway = falls ? 0 : Math.sin(pin.wobble * 38) * pin.wobble * 0.13;
    const tilt = pin.tilt + sway;
    const height = Math.cos(tilt) * (tall / 2) + Math.abs(Math.sin(tilt)) * radius * 0.8;
    this.at.set(
      lane + pin.x + (falls ? pin.vx * ahead : 0),
      height + hop + lift,
      -(pin.z + back + (falls ? pin.vz * ahead : 0)),
    );
    this.axis.set(-Math.cos(pin.heading), 0, -Math.sin(pin.heading));
    this.turn.setFromAxisAngle(this.axis, tilt);
    this.matrix.compose(this.at, this.turn, this.one);
    this.mesh.setMatrixAt(this.count, this.matrix);
    this.mesh.setColorAt(this.count, gold ? this.gold : this.plain);
    this.mirror?.setMatrixAt(this.count, this.turned.multiplyMatrices(MIRROR, this.matrix));
    this.mirror?.setColorAt(this.count, gold ? this.gold : this.plain);
    this.count++;
  }

  dispose(): void {
    this.mesh.dispose();
    this.mirror?.dispose();
  }
}

/** A player's ball. It waits in its brass cup, rolls, and drops into the pit. */
export class BallModel {
  private readonly ball: Mesh;
  private readonly mirror: Mesh | null;
  private readonly shade: Mesh;
  private readonly turn = new Quaternion();
  private readonly axis = new Vector3();
  private readonly last = new Vector3();
  private size = 0;

  constructor(scene: Scene, seat: number, low: boolean, soft: Texture) {
    const map = ballTexture(seat);
    const shape = new SphereGeometry(PINS.ballRadius, low ? 16 : 26, low ? 12 : 18);
    this.ball = new Mesh(shape, new MeshPhongMaterial({ map, shininess: 110, specular: "#b5b5b5" }));
    this.ball.castShadow = true;
    this.ball.rotation.set(-0.7, -Math.PI / 2, 0, "YXZ");
    this.mirror = low ? null : new Mesh(shape, new MeshBasicMaterial({ map, ...MIRRORED }));
    if (this.mirror) {
      this.mirror.matrixAutoUpdate = false;
      this.mirror.renderOrder = ORDER.mirror;
    }
    this.shade = new Mesh(
      new PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: soft, color: "#1c0b08", transparent: true, opacity: 0.6, depthWrite: false }),
    );
    this.shade.renderOrder = 2;
    scene.add(this.ball, this.shade);
    if (this.mirror) scene.add(this.mirror);
  }

  update(p: Readonly<Player>, active: boolean, lane: number, ahead: number, dt: number, time: number): void {
    const { roll } = p;
    const here = active && (roll !== null || p.stage === "aim");
    this.size = here ? this.size + (1 - this.size) * damp(roll ? 60 : 12, dt) : 0;
    let sunk = 0;
    if (roll) {
      const x = lane + roll.x + (roll.gutter ? 0 : roll.vx * ahead);
      const z = -(roll.z + (roll.gutter ? roll.speed : roll.vz) * ahead);
      sunk = clamp((-z - PINS.pit) / 0.4, 0, 1);
      const y = PINS.ballRadius - (roll.gutter ? 0.12 : 0) - sunk * 0.6;
      const far = Math.hypot(x - this.last.x, z - this.last.z);
      if (far > 0.0001 && far < 2) {
        this.axis.set((z - this.last.z) / far, 0, -(x - this.last.x) / far);
        this.ball.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis, far / PINS.ballRadius));
      }
      this.ball.position.set(x, y, z);
    } else {
      this.ball.position.set(lane, PINS.ballRadius + 0.05 + Math.abs(Math.sin(time * 2.4 + lane)) * 0.03, 0.42);
    }
    this.last.copy(this.ball.position);
    this.ball.visible = here && sunk < 1;
    this.ball.scale.setScalar(Math.max(0.01, this.size));
    this.shade.visible = this.ball.visible && !roll?.gutter;
    this.shade.position.set(this.ball.position.x, 0.012, this.ball.position.z);
    if (!this.mirror) return;
    this.mirror.visible = this.ball.visible && roll !== null && !roll.gutter;
    this.ball.updateMatrix();
    this.mirror.matrix.multiplyMatrices(MIRROR, this.ball.matrix);
  }
}

const DOTS = 24;

/** Dots along the way that each ball has rolled. They stay until the next throw, so everyone can learn from them. */
export class Trails {
  private readonly mesh: InstancedMesh;
  private readonly made: number[];
  private readonly size: number[];
  private readonly matrix = new Matrix4();
  private readonly spots: { x: number; z: number }[][];

  constructor(scene: Scene, seats: readonly number[]) {
    this.mesh = new InstancedMesh(
      new CircleGeometry(0.06, 12).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }),
      seats.length * DOTS,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.made = seats.map(() => 0);
    this.size = seats.map(() => 0);
    this.spots = seats.map(() => []);
    const color = new Color();
    seats.forEach((seat, lane) => {
      for (let i = 0; i < DOTS; i++) {
        this.mesh.setMatrixAt(lane * DOTS + i, this.matrix.makeScale(0, 0, 0));
        this.mesh.setColorAt(lane * DOTS + i, color.set(seatLook(seat).color).lerp(new Color("#ffffff"), 0.25));
      }
    });
    scene.add(this.mesh);
  }

  update(players: readonly Player[], lanes: readonly number[], dt: number): void {
    const gap = RULES.length / DOTS;
    players.forEach((p, lane) => {
      const spots = this.spots[lane] as { x: number; z: number }[];
      const { roll } = p;
      if (roll && roll.z < (this.made[lane] as number) * gap - gap) {
        spots.length = 0;
        this.made[lane] = 0;
      }
      if (roll && !roll.gutter) {
        this.size[lane] = 1;
        while ((this.made[lane] as number) < DOTS && roll.z >= ((this.made[lane] as number) + 0.5) * gap) {
          spots.push({ x: (lanes[lane] as number) + roll.x, z: -roll.z });
          (this.made[lane] as number)++;
        }
      } else if (!roll && p.ball === 0 && p.stage === "aim")
        this.size[lane] = Math.max(0, (this.size[lane] as number) - dt * 3);
      for (let i = 0; i < DOTS; i++) {
        const spot = spots[i];
        const s = spot ? (this.size[lane] as number) : 0;
        this.matrix.makeScale(s, 1, s);
        this.matrix.setPosition(spot?.x ?? 0, 0.015, spot?.z ?? 0);
        this.mesh.setMatrixAt(lane * DOTS + i, this.matrix);
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.dispose();
  }
}
