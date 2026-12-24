import { CircleGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from "three";
import { type Drawing, MAX_INK } from "./drawing.ts";
import { damp } from "./math.ts";

const MOST = MAX_INK / 2 + 8;

/**
 * The lines of one drawing on a square page, and the thing that draws them. Each piece of a line is one copy of a small shape, so a new one
 * costs almost nothing. Whoever owns the scene frees the meshes.
 */
export class Ink {
  readonly group = new Group();
  private readonly size: number;
  private readonly lines: InstancedMesh;
  private readonly dots: InstancedMesh;
  private readonly brush: Group;
  private readonly width: number;
  private readonly waiting: [number, number, number, number][] = [];
  private stroke = 0;
  private point = 0;
  private clears = 0;
  private idle = 9;
  private tipX = 0;
  private tipY = 0;

  /** `size` is the side of the page in the scene. The tip of `brush` is at its origin. */
  constructor(size: number, color: string, brush: Group, width = 0.085) {
    this.size = size;
    this.brush = brush;
    this.width = width;
    const paint = new MeshBasicMaterial({ color });
    this.lines = new InstancedMesh(new PlaneGeometry(1, 1), paint, MOST);
    this.dots = new InstancedMesh(new CircleGeometry(0.5, 10), paint, MOST);
    for (const mesh of [this.lines, this.dots]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.group.add(this.brush);
  }

  /** Follows the page. Returns how much was drawn in this picture, for the sound of the brush. */
  update(page: Readonly<Drawing>, dt: number): number {
    if (page.clears !== this.clears || page.strokes.length < this.stroke) this.wipe(page.clears);
    for (; this.stroke < page.strokes.length; this.stroke++, this.point = 0) {
      const line = page.strokes[this.stroke] as number[];
      const count = line.length / 2;
      for (; this.point < count; this.point++) {
        const k = Math.max(0, this.point - 1) * 2;
        this.waiting.push([line[k], line[k + 1], line[this.point * 2], line[this.point * 2 + 1]] as [
          number,
          number,
          number,
          number,
        ]);
      }
      // The last line may still grow.
      if (this.stroke === page.strokes.length - 1) break;
    }
    // Lines arrive in bursts. Spread each burst until the next, so the brush seems to move all the time.
    const count = Math.min(this.waiting.length, Math.ceil(this.waiting.length * damp(7, dt) + dt * 24));
    for (const part of this.waiting.splice(0, count)) this.add(...part);
    this.moveBrush(dt, count > 0);
    return count;
  }

  private wipe(clears: number): void {
    this.clears = clears;
    this.stroke = this.point = 0;
    this.waiting.length = 0;
    this.lines.count = this.dots.count = 0;
  }

  /** A new round. */
  reset(): void {
    this.wipe(0);
    this.idle = 9;
  }

  private add(ax: number, ay: number, bx: number, by: number): void {
    const n = this.dots.count;
    if (n >= MOST) return;
    const [x1, y1, x2, y2] = [ax - 0.5, 0.5 - ay, bx - 0.5, 0.5 - by].map((v) => v * this.size) as [
      number,
      number,
      number,
      number,
    ];
    const width = this.width * (0.92 + 0.16 * Math.sin(n * 0.37));
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy);
    put(this.dots, n, x2, y2, width, 0, width);
    if (length > 0) {
      const m = this.lines.count++;
      put(this.lines, m, (x1 + x2) / 2, (y1 + y2) / 2, dx, dy, width);
    }
    this.dots.count = n + 1;
    this.tipX = x2;
    this.tipY = y2;
  }

  private moveBrush(dt: number, busy: boolean): void {
    this.idle = busy ? 0 : this.idle + dt;
    const away = Math.min(1, Math.max(0, this.idle - 0.35) * 2.5);
    this.brush.visible = away < 1;
    const { position } = this.brush;
    const snap = damp(26, dt);
    position.x += (this.tipX - position.x) * snap;
    position.y += (this.tipY - position.y) * snap;
    position.z = 0.05 + away * 1.6;
  }
}

const matrix = new Matrix4();

/** Places one copy: its long side along `dx, dy` and its short side `width`. */
function put(mesh: InstancedMesh, i: number, x: number, y: number, dx: number, dy: number, width: number): void {
  const e = matrix.elements;
  const length = Math.hypot(dx, dy) || 1;
  e[0] = dx;
  e[1] = dy;
  e[4] = (-dy / length) * width;
  e[5] = (dx / length) * width;
  e[12] = x;
  e[13] = y;
  mesh.setMatrixAt(i, matrix);
  mesh.instanceMatrix.addUpdateRange(i * 16, 16);
  mesh.instanceMatrix.needsUpdate = true;
}
