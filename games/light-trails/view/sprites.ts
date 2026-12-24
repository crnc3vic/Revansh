import { seatLook, shapePoints } from "@gamerr/kit";
import {
  CanvasTexture,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
} from "three";

/** Cells 0 to 7 hold the shape of each seat, in its colour. */
export const CROWN = 8;
export const PUFF = 9;
export const SPARK = 10;
const GRID = 4;
const CELL = 128;

/** One picture with every flat drawing of the game, so that all sprites share a texture. */
export function drawAtlas(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = GRID * CELL;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  const at = (cell: number, draw: () => void) => {
    g.save();
    g.translate(((cell % GRID) + 0.5) * CELL, (Math.floor(cell / GRID) + 0.5) * CELL);
    draw();
    g.restore();
  };
  const outline = (points: readonly (readonly [number, number])[], size: number, fill: string, edge: string) => {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x * size, -y * size);
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = 20;
    g.strokeStyle = edge;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
  };
  for (let seat = 0; seat < 8; seat++) {
    const { color, shape } = seatLook(seat);
    at(seat, () => outline(shapePoints(shape), 43, color, "#10222b"));
  }
  const crown = [
    [-1, -0.6],
    [1, -0.6],
    [1.1, 0.6],
    [0.5, 0.05],
    [0, 0.85],
    [-0.5, 0.05],
    [-1.1, 0.6],
  ] as const;
  at(CROWN, () => outline(crown, 40, "#ffd45e", "#10222b"));
  const soft = (cell: number, stops: [number, number][]) =>
    at(cell, () => {
      const fill = g.createRadialGradient(0, 0, 0, 0, 0, CELL / 2 - 2);
      for (const [where, alpha] of stops) fill.addColorStop(where, `rgba(255,255,255,${alpha})`);
      g.fillStyle = fill;
      g.fillRect(-CELL / 2, -CELL / 2, CELL, CELL);
    });
  soft(PUFF, [
    [0, 0.75],
    [0.4, 0.5],
    [0.75, 0.14],
    [1, 0],
  ]);
  soft(SPARK, [
    [0, 1],
    [0.22, 0.9],
    [0.45, 0.25],
    [1, 0],
  ]);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const VERTEX = /* glsl */ `
attribute vec4 place;
attribute vec4 tint;
attribute vec2 kind;
varying vec2 vUv;
varying vec4 vTint;
varying float vAdd;
void main() {
  float column = mod(kind.x, ${GRID}.0);
  float row = floor(kind.x / ${GRID}.0);
  vUv = (vec2(column, ${GRID - 1}.0 - row) + uv) / ${GRID}.0;
  vTint = tint;
  vAdd = kind.y;
  vec4 at = viewMatrix * vec4(place.xyz, 1.0);
  at.xy += position.xy * place.w;
  gl_Position = projectionMatrix * at;
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D atlas;
varying vec2 vUv;
varying vec4 vTint;
varying float vAdd;
void main() {
  vec4 t = texture2D(atlas, vUv);
  gl_FragColor = vec4(t.rgb * vTint.rgb, 1.0);
  #include <colorspace_fragment>
  float a = t.a * vTint.a;
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vAdd));
}`;

/** Flat pictures that always face the camera, all in one draw call. Refilled for every frame. */
export class Sprites {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly place: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;
  private readonly kind: InstancedBufferAttribute;
  private readonly most: number;
  private count = 0;

  constructor(atlas: CanvasTexture, most: number, onTop: boolean) {
    this.most = most;
    const quad = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute("position", quad.getAttribute("position"));
    geometry.setAttribute("uv", quad.getAttribute("uv"));
    const attribute = (name: string, size: number) => {
      const made = new InstancedBufferAttribute(new Float32Array(most * size), size);
      made.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, made);
      return made;
    };
    this.place = attribute("place", 4);
    this.tint = attribute("tint", 4);
    this.kind = attribute("kind", 2);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: { atlas: { value: atlas } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        depthTest: !onTop,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  begin(): void {
    this.count = 0;
  }

  /** `glow` 1 adds light to what is behind, 0 covers it. */
  add(x: number, y: number, z: number, size: number, cell: number, color: Color, alpha: number, glow = 0): void {
    if (this.count >= this.most) return;
    const i = this.count++;
    this.place.setXYZW(i, x, y, z, size);
    this.tint.setXYZW(i, color.r, color.g, color.b, alpha);
    this.kind.setXY(i, cell, glow);
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.count;
    for (const [attribute, size] of [
      [this.place, 4],
      [this.tint, 4],
      [this.kind, 2],
    ] as const) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * size);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export const WHITE = new Color("#ffffff");
