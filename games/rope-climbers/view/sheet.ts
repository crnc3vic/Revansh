import { BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearMipmapLinearFilter, SRGBColorSpace } from "three";

export type Pen = CanvasRenderingContext2D;

/** A drawing in game units, with y pointing up. `box` is left, bottom, width, height. */
export interface Drawing {
  box: readonly [number, number, number, number];
  draw(c: Pen): void;
}

/** All drawings of one kind on a single texture, so that they share a material. */
export class Sheet<Name extends string> {
  readonly texture: CanvasTexture;
  private readonly places = new Map<Name, { uv: [number, number, number, number]; box: Drawing["box"] }>();

  constructor(drawings: Record<Name, Drawing>, width: number, height: number, scale: number) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext("2d") as Pen;
    c.lineJoin = c.lineCap = "round";
    let x = 0;
    let y = 0;
    let row = 0;
    const gap = 6;
    const all = (Object.entries(drawings) as [Name, Drawing][]).sort((a, b) => b[1].box[3] - a[1].box[3]);
    for (const [name, { box, draw }] of all) {
      const w = Math.ceil(box[2] * scale);
      const h = Math.ceil(box[3] * scale);
      if (x + w + gap > width) {
        x = 0;
        y += row + gap;
        row = 0;
      }
      if (y + h > height) throw new Error(`The sheet is too small for ${name}`);
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      c.translate(x - box[0] * scale, y + (box[1] + box[3]) * scale);
      c.scale(scale, -scale);
      draw(c);
      c.restore();
      this.places.set(name, { uv: [x / width, 1 - (y + h) / height, (x + w) / width, 1 - y / height], box });
      x += w + gap;
      row = Math.max(row, h);
    }
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.anisotropy = 4;
  }

  /** A flat piece with this drawing. Its origin is the origin of the drawing. */
  piece(name: Name): BufferGeometry {
    const quads = new Quads();
    this.add(quads, name, 0, 0, 0);
    return quads.build();
  }

  add(quads: Quads, name: Name, x: number, y: number, z: number, sx = 1, sy = sx): void {
    const place = this.places.get(name);
    if (!place) return;
    const { uv, box } = place;
    quads.add([x + box[0] * sx, y + box[1] * sy, x + (box[0] + box[2]) * sx, y + (box[1] + box[3]) * sy], z, uv);
  }
}

/** Collects flat pieces into one geometry. */
export class Quads {
  private readonly position: number[] = [];
  private readonly uv: number[] = [];

  add([x0, y0, x1, y1]: number[], z: number, [u0, v0, u1, v1]: number[]): void {
    const p = [x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1] as number[];
    const t = [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1] as number[];
    for (let i = 0; i < 12; i += 2) {
      this.position.push(p[i] as number, p[i + 1] as number, z);
      this.uv.push(t[i] as number, t[i + 1] as number);
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.position, 3));
    g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
