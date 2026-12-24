import { seatLook } from "@gamerr/kit";
import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, TorusGeometry } from "three";
import { COLUMN, hookY, type Player, pieceOf, type State } from "../sim/index.ts";
import { PIECES } from "../sim/pieces.ts";
import { BRASS, badge, block, Copies, INK, merge, tint } from "./shapes.ts";

/** Two players can share a row. The second one hangs a little closer to the camera. */
const Z = [0, 2.1] as const;

/** Cables, hooks and labels of all players, and the light that shows where a piece will land. */
export class Hooks {
  readonly group = new Group();
  private readonly cables: Copies;
  private readonly hooks: Copies;
  private readonly beams: Copies;
  private readonly spots: Copies;
  private readonly labels = new Map<number, Mesh>();
  private readonly place = new Matrix4();
  /** Seconds since each piece arrived, for a short swing. */
  readonly fresh = new Map<number, number>();

  constructor(seats: readonly number[]) {
    const n = seats.length;
    const box = new BoxGeometry(1, 1, 1);
    const light = { transparent: true, depthWrite: false } as const;
    this.cables = new Copies(box, new MeshBasicMaterial(), n, true);
    this.hooks = new Copies(
      merge([
        block(0.5, 0.42, 0.4, INK, 0, 0.62, 0),
        tint(new TorusGeometry(0.24, 0.07, 6, 14, Math.PI * 1.4).rotateZ(-Math.PI * 0.9), BRASS, 0, 0.22, 0),
      ]),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }),
      n,
    );
    this.beams = new Copies(box.clone(), new MeshBasicMaterial({ ...light, opacity: 0.1 }), n, true);
    this.spots = new Copies(box.clone(), new MeshBasicMaterial({ ...light, opacity: 0.95 }), n, true);
    const flat = new MeshBasicMaterial({ vertexColors: true });
    for (const seat of seats) {
      const label = new Mesh(badge(seat, 0.62, INK), flat);
      this.labels.set(seat, label);
      this.group.add(label);
    }
    for (const c of this.all()) this.group.add(c.mesh);
  }

  private all = () => [this.cables, this.hooks, this.beams, this.spots];

  /** Where the hook of a player is in the picture. */
  depth(state: Readonly<State>, p: Readonly<Player>): number {
    const first = state.players.find((q) => q.row === p.row);
    return first === p ? Z[0] : Z[1];
  }

  update(state: Readonly<State>, ahead: number, dt: number, big: number): void {
    const open = state.phase === "ready" || state.phase === "play";
    for (const c of this.all()) c.begin();
    for (const p of state.players) {
      const label = this.labels.get(p.seat);
      if (!label) continue;
      label.visible = open;
      if (!open) continue;
      const { color } = seatLook(p.seat);
      const x = p.x + p.vx * ahead;
      const y = hookY(state, p);
      const z = this.depth(state, p);
      const holds = p.wait === 0;
      this.fresh.set(p.seat, holds ? (this.fresh.get(p.seat) ?? 0) + dt : 0);
      const shape = pieceOf(state, p);
      const { top, half } = size(state.belt[p.taken % state.belt.length] as number, p.angle);
      const hang = holds ? y + top : y + 0.6;
      this.hooks.add(this.place.makeTranslation(x, hang, z));
      this.cables.add(this.place.makeScale(0.07, 40, 0.07).setPosition(x, hang + 20.8, z), "#d9cdb8");
      // A small label grows back while the next piece is on its way.
      const ready = holds ? 1 : 0.9 - 0.4 * Math.min(1, p.wait / 2.5);
      label.position.set(x, hang + 1.2, z + 0.3);
      label.scale.setScalar(big * ready);
      if (!holds) continue;
      const ground = below(state, x, half * 0.94);
      const low = y - shape.radius * 0.5;
      const height = Math.max(0.1, low - ground);
      this.beams.add(this.place.makeScale(half * 2, height, 0.02).setPosition(x, ground + height / 2, 1.2), color);
      if (ground > -1)
        this.spots.add(this.place.makeScale(half * 2, 0.13, 0.1).setPosition(x, ground + 0.06, 1.15), color);
    }
    for (const c of this.all()) c.end();
  }
}

/** Room above the middle and to each side of a piece at an angle. */
function size(piece: number, angle: number): { top: number; half: number } {
  let top = 0;
  let half = 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (const [x, y] of PIECES[piece]?.corners ?? []) {
    top = Math.max(top, x * sin + y * cos);
    half = Math.max(half, Math.abs(x * cos - y * sin));
  }
  return { top, half };
}

/** Height at which a piece this wide would touch the tower. */
function below(state: Readonly<State>, x: number, half: number): number {
  const from = Math.max(0, Math.floor((x - half + state.edge) / COLUMN));
  const to = Math.min(state.skyline.length - 1, Math.floor((x + half + state.edge) / COLUMN));
  let top = -2.6;
  for (let i = from; i <= to; i++) top = Math.max(top, state.skyline[i] as number);
  return top;
}
