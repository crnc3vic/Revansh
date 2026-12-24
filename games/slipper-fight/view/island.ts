import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  type IUniform,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  type Texture,
} from "three";
import { COLUMNS, type Island, middle, ROWS, TILE } from "../sim/islands.ts";
import { LOOKS, type Look, paving } from "./paint.ts";

export const WALL = 1.75;
const BENCH = 0.72;

interface Lump {
  /** Which tiles belong to it. */
  has(tile: string): boolean;
  /** Tiles beside which no side is drawn. */
  hides(tile: string): boolean;
  bottom: number;
  top: number;
  topColor(i: number, tile: string): string;
  sideColor: string;
  /** How dark a side is at its bottom. */
  shade: number;
}

/** Tops and visible sides of all tiles of one kind, in one piece. */
class Builder {
  private readonly at: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly uv: number[] = [];
  private readonly c = new Color();

  add(island: Island, lump: Lump): this {
    const tile = (c: number, r: number) =>
      c < 0 || r < 0 || c >= COLUMNS || r >= ROWS ? "" : (island.tiles[r * COLUMNS + c] as string);
    for (let i = 0; i < island.tiles.length; i++) {
      const c = i % COLUMNS;
      const r = Math.floor(i / COLUMNS);
      const t = tile(c, r);
      if (!lump.has(t)) continue;
      const m = middle(i);
      const [l, n, f, k] = [m.x - TILE / 2, m.x + TILE / 2, -m.y - TILE / 2, -m.y + TILE / 2];
      const { top: y, bottom: b } = lump;
      this.quad([l, y, k, n, y, k, n, y, f, l, y, f], [0, 1, 0], lump.topColor(i, t), 1, 1, true);
      const side = (c2: number, r2: number, points: number[], normal: [number, number, number]) => {
        if (!lump.has(tile(c2, r2)) && !lump.hides(tile(c2, r2)))
          this.quad(points, normal, lump.sideColor, lump.shade, 1, false);
      };
      side(c, r + 1, [l, b, k, n, b, k, n, y, k, l, y, k], [0, 0, 1]);
      side(c, r - 1, [n, b, f, l, b, f, l, y, f, n, y, f], [0, 0, -1]);
      side(c - 1, r, [l, b, f, l, b, k, l, y, k, l, y, f], [-1, 0, 0]);
      side(c + 1, r, [n, b, k, n, b, f, n, y, f, n, y, k], [1, 0, 0]);
    }
    return this;
  }

  /** Four corners against the clock. The first two are the lower ones of a side. */
  private quad(p: number[], n: number[], paint: string, low: number, high: number, flat: boolean): void {
    this.c.set(paint);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z] = [p[k * 3] as number, p[k * 3 + 1] as number, p[k * 3 + 2] as number];
      const s = k < 2 ? low : high;
      this.at.push(x, y, z);
      this.normal.push(...n);
      this.color.push(this.c.r * s, this.c.g * s, this.c.b * s);
      this.uv.push((flat || n[0] === 0 ? x : z) / 8, (flat ? -z : y) / 8);
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.at, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.normal, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.color, 3));
    g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

const solid = ".=#on";

/** Keeps what every island needs, and builds the ground of one island at a time. */
export class Ground {
  readonly group = new Group();
  readonly sea: Mesh;
  private readonly seaPaint: MeshPhongMaterial;
  private readonly textures: Record<Look["paving"], Texture> = {
    stone: paving("stone"),
    wood: paving("wood"),
    earth: paving("earth"),
  };
  private readonly floorPaint = new MeshLambertMaterial({ vertexColors: true });
  private readonly wallPaint = new MeshLambertMaterial({ vertexColors: true });
  private readonly foamPaint = new MeshBasicMaterial({ color: "#d4efe9", transparent: true, opacity: 0.55 });
  private readonly floor = new Mesh(new BufferGeometry(), this.floorPaint);
  private readonly walls = new Mesh(new BufferGeometry(), this.wallPaint);
  private readonly foam = new Mesh(new BufferGeometry(), this.foamPaint);
  look: Look = LOOKS.yard;

  constructor(time: IUniform<number>) {
    this.seaPaint = seaPaint(time);
    this.sea = new Mesh(new PlaneGeometry(150, 100), this.seaPaint);
    this.sea.rotation.x = -Math.PI / 2;
    this.floorPaint.map = this.textures.stone;
    this.wallPaint.map = this.textures.stone;
    this.floor.receiveShadow = this.walls.receiveShadow = this.walls.castShadow = true;
    this.group.add(this.sea, this.floor, this.walls, this.foam);
  }

  show(island: Island): void {
    const look = LOOKS[island.theme];
    this.look = look;
    this.floorPaint.map = this.textures[look.paving];
    this.seaPaint.color.set(look.sea);
    this.sea.position.y = -look.depth;
    const never = () => false;
    this.set(
      this.floor,
      new Builder().add(island, {
        has: (t) => t !== "" && solid.includes(t),
        hides: never,
        bottom: -look.depth - 0.4,
        top: 0,
        topColor: (i, t) => (t === "=" ? look.plank : (i + Math.floor(i / COLUMNS)) % 2 ? look.floor : look.floor2),
        sideColor: look.side,
        shade: look.depth > 3 ? 0.25 : 0.6,
      }),
    );
    this.set(
      this.walls,
      new Builder()
        .add(island, {
          has: (t) => t === "#",
          hides: never,
          bottom: 0,
          top: WALL,
          topColor: () => look.roof,
          sideColor: look.wall,
          shade: 0.72,
        })
        .add(island, {
          has: (t) => t === "n",
          hides: (t) => t === "#",
          bottom: 0,
          top: BENCH,
          topColor: () => look.bench,
          sideColor: look.bench,
          shade: 0.6,
        }),
    );
    this.foam.visible = look.depth < 3;
    this.foam.position.y = -look.depth + 0.06;
    this.set(this.foam, foamRim(island));
  }

  private set(mesh: Mesh, from: Builder | BufferGeometry): void {
    mesh.geometry.dispose();
    mesh.geometry = from instanceof Builder ? from.build() : from;
  }

  dispose(): void {
    for (const t of Object.values(this.textures)) t.dispose();
  }
}

/** A pale band where the sea meets the island. */
function foamRim(island: Island): BufferGeometry {
  const at: number[] = [];
  const wide = 0.42;
  island.tiles.split("").forEach((t, i) => {
    if (!solid.includes(t)) return;
    const m = middle(i);
    const [l, r, f, n] = [m.x - 1 - wide, m.x + 1 + wide, -m.y - 1 - wide, -m.y + 1 + wide];
    at.push(l, 0, n, r, 0, n, r, 0, f, l, 0, n, r, 0, f, l, 0, f);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  return g;
}

/** Light that ripples over the water, made from a few folded waves. */
function seaPaint(time: IUniform<number>): MeshPhongMaterial {
  const paint = new MeshPhongMaterial({ shininess: 40, specular: "#1a3236" });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSea;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSea = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSea;\nuniform float time;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 p = vSea * 0.3;
        float swell = sin(vSea.x * 0.16 + time * 0.5) * sin(vSea.y * 0.21 - time * 0.4);
        p += vec2(sin(p.y * 1.3 + time * 0.5), cos(p.x * 1.2 - time * 0.4)) * 0.8;
        float web = abs(sin(p.x) * cos(p.y));
        p += vec2(sin(p.y * 1.5 + time * 0.3 + 2.0), cos(p.x * 1.4 - time * 0.6)) * 0.7;
        web = min(web, abs(sin(p.x) * cos(p.y)));
        diffuseColor.rgb *= 1.0 + swell * 0.1;
        diffuseColor.rgb += vec3(0.04, 0.1, 0.09) * pow(1.0 - clamp(web * 2.0, 0.0, 1.0), 4.0);`,
      );
  };
  return paint;
}
