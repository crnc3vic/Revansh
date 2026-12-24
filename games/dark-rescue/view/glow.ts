import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  LinearFilter,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OrthographicCamera,
  RedFormat,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { blocks, COLS, type Mine, ROWS } from "../sim/mine.ts";

/** The light map covers a little more than the mine. */
export const WIDE = COLS + 1;
export const HIGH = ROWS + 1;
const MAX_RAYS = 1100;
/** How far light goes into rock, so that walls show their edge. */
const INTO_ROCK = 0.5;

export interface Ray {
  x: number;
  y: number;
  radius: number;
  /** Direction and half width of a beam. Half a turn shines everywhere. */
  face: number;
  half: number;
  color: readonly [number, number, number];
}

/**
 * All light in the mine. Every source is a fan of triangles that stops at rock, drawn from above into a small
 * picture. Materials made by `lit` multiply their colour with it, so shadows cost one texture read.
 */
export class Glow {
  private readonly target: WebGLRenderTarget;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-WIDE / 2, WIDE / 2, HIGH / 2, -HIGH / 2, -1, 1);
  private readonly place = new BufferAttribute(new Float32Array(MAX_RAYS * 9), 3).setUsage(DynamicDrawUsage);
  private readonly fall = new BufferAttribute(new Float32Array(MAX_RAYS * 9), 3).setUsage(DynamicDrawUsage);
  private readonly paint = new BufferAttribute(new Float32Array(MAX_RAYS * 9), 3).setUsage(DynamicDrawUsage);
  private readonly fans: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly seenData = new Uint8Array(WIDE * HIGH);
  private readonly seen: DataTexture;
  private readonly uniforms: Record<string, { value: unknown }>;
  private readonly known = new Float32Array(WIDE * HIGH);
  private count = 0;

  constructor(size: number) {
    this.target = new WebGLRenderTarget(Math.round(WIDE * size), Math.round(HIGH * size), {
      depthBuffer: false,
      samples: 4,
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", this.place);
    geometry.setAttribute("fall", this.fall);
    geometry.setAttribute("paint", this.paint);
    this.fans = new Mesh(
      geometry,
      new ShaderMaterial({
        blending: AdditiveBlending,
        side: DoubleSide,
        depthTest: false,
        depthWrite: false,
        vertexShader: `attribute vec3 fall; attribute vec3 paint; varying vec3 vFall; varying vec3 vPaint;
          void main() { vFall = fall; vPaint = paint; gl_Position = projectionMatrix * vec4(position, 1.0); }`,
        // fall.xy: offset from the source as a share of its reach. fall.z: place across a beam, -1 to 1.
        fragmentShader: `varying vec3 vFall; varying vec3 vPaint;
          void main() {
            float d = length(vFall.xy);
            float soft = pow(max(0.0, 1.0 - d), 1.25);
            float edge = 1.0 - smoothstep(0.55, 1.0, abs(vFall.z));
            gl_FragColor = vec4(vPaint * soft * edge, 1.0);
          }`,
      }),
    );
    this.fans.frustumCulled = false;
    this.scene.add(this.fans);
    this.seen = new DataTexture(this.seenData, WIDE, HIGH, RedFormat);
    this.seen.minFilter = this.seen.magFilter = LinearFilter;
    this.uniforms = {
      uLight: { value: this.target.texture },
      uSeen: { value: this.seen },
      uAll: { value: 0 },
    };
  }

  get texture() {
    return this.target.texture;
  }

  /** 1 while the mine's own lights are on, 0 in the dark. */
  set all(value: number) {
    (this.uniforms.uAll as { value: number }).value = value;
  }

  /** A material that shows only where light falls. `own` is the share that shines by itself. */
  lit(own = 0): MeshLambertMaterial {
    return this.adapt(new MeshLambertMaterial({ vertexColors: true }), own);
  }

  adapt<M extends Material>(material: M, own = 0): M {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vMap;")
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec4 onMap = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            onMap = instanceMatrix * onMap;
          #endif
          onMap = modelMatrix * onMap;
          vMap = vec2(onMap.x / ${WIDE.toFixed(1)} + 0.5, 0.5 - onMap.z / ${HIGH.toFixed(1)});`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec2 vMap; uniform sampler2D uLight; uniform sampler2D uSeen; uniform float uAll;",
        )
        .replace(
          "#include <opaque_fragment>",
          `#include <opaque_fragment>
          vec3 beam = texture2D(uLight, vMap).rgb * 2.3;
          // Bright spots keep their colour.
          beam /= 1.0 + 0.42 * max(beam.r, max(beam.g, beam.b));
          float seen = texture2D(uSeen, vMap).r;
          float grey = dot(gl_FragColor.rgb, vec3(0.3, 0.5, 0.2));
          gl_FragColor.rgb = gl_FragColor.rgb * (beam + vec3(0.95, 0.88, 0.8) * uAll + ${own.toFixed(2)} * (1.0 - 0.7 * min(1.0, beam.g)))
            + grey * vec3(0.10, 0.16, 0.30) * (0.1 + seen * 0.55);`,
        );
    };
    material.customProgramCacheKey = () => `lit${own}`;
    return material;
  }

  /** A thin haze that makes beams visible in the air. */
  haze(): Mesh {
    const geometry = new BufferGeometry();
    const [w, h] = [WIDE / 2, HIGH / 2];
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-w, 0, -h, -w, 0, h, w, 0, h, -w, 0, -h, w, 0, h, w, 0, -h]), 3),
    );
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1]), 2));
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        map: this.target.texture,
        blending: AdditiveBlending,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    mesh.position.y = 1.2;
    mesh.renderOrder = 5;
    return mesh;
  }

  /** Shows what the crew has seen so far. Fades in, so that it does not pop. */
  remember(seen: readonly number[], dt: number): void {
    const pace = Math.min(1, dt * 3);
    let changed = false;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        // The picture is upside down, as textures are.
        const i = (HIGH - 1 - y) * WIDE + x;
        const want = seen[y * COLS + x] as number;
        const is = this.known[i] as number;
        if (Math.abs(want - is) < 0.01) continue;
        this.known[i] = is + (want - is) * (want < is ? 1 : pace);
        this.seenData[i] = Math.round((this.known[i] as number) * 255);
        changed = true;
      }
    }
    if (changed) this.seen.needsUpdate = true;
  }

  begin(): void {
    this.count = 0;
  }

  shine(m: Mine, open: number, ray: Ray): void {
    const all = ray.half >= Math.PI;
    const rays = all ? 56 : 64;
    let lastX = 0;
    let lastY = 0;
    for (let n = 0; n <= rays; n++) {
      const across = (n / rays) * 2 - 1;
      const turn = ray.face + across * ray.half;
      const dx = Math.cos(turn);
      const dy = Math.sin(turn);
      const reach = cast(m, open, ray.x, ray.y, dx, dy, ray.radius);
      const x = dx * reach;
      const y = dy * reach;
      if (n > 0 && this.count < MAX_RAYS) {
        const k = this.count * 9;
        const cx = ray.x - (COLS - 1) / 2;
        const cy = (ROWS - 1) / 2 - ray.y;
        const place = this.place.array;
        const fall = this.fall.array;
        // Number by number, because a list for each ray would keep the garbage collector busy. Every third stays 0.
        place[k] = cx;
        place[k + 1] = cy;
        place[k + 3] = cx + lastX;
        place[k + 4] = cy - lastY;
        place[k + 6] = cx + x;
        place[k + 7] = cy - y;
        const r = ray.radius;
        const e0 = all ? 0 : across - 2 / rays;
        const e1 = all ? 0 : across;
        fall[k + 2] = (e0 + e1) / 2;
        fall[k + 3] = lastX / r;
        fall[k + 4] = lastY / r;
        fall[k + 5] = e0;
        fall[k + 6] = x / r;
        fall[k + 7] = y / r;
        fall[k + 8] = e1;
        for (let c = 0; c < 9; c += 3) this.paint.array.set(ray.color, k + c);
        this.count++;
      }
      lastX = x;
      lastY = y;
    }
  }

  draw(renderer: WebGLRenderer): void {
    this.fans.geometry.setDrawRange(0, this.count * 3);
    for (const a of [this.place, this.fall, this.paint]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * 9);
      a.needsUpdate = true;
    }
    renderer.setRenderTarget(this.target);
    renderer.setClearColor("#000000", 1);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.target.dispose();
    this.seen.dispose();
    this.fans.geometry.dispose();
    this.fans.material.dispose();
  }
}

/** Length of a ray until it is a little way inside rock, so that the faces of walls catch light. */
function cast(m: Mine, open: number, x: number, y: number, dx: number, dy: number, most: number): number {
  let cx = Math.round(x);
  let cy = Math.round(y);
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const wide = Math.abs(1 / dx);
  const tall = Math.abs(1 / dy);
  let nextX = Math.abs((cx + sx * 0.5 - x) / dx);
  let nextY = Math.abs((cy + sy * 0.5 - y) / dy);
  let at = 0;
  let into = -1;
  while (at < most) {
    if (nextX < nextY) {
      at = nextX;
      nextX += wide;
      cx += sx;
    } else {
      at = nextY;
      nextY += tall;
      cy += sy;
    }
    const solid = cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS || blocks(m, cy * COLS + cx, open);
    // Never out of the far side of a corner.
    if (into >= 0 && (!solid || at > into + INTO_ROCK)) return Math.min(most, at, into + INTO_ROCK);
    if (solid && into < 0) into = at;
  }
  return into < 0 ? most : Math.min(most, into + INTO_ROCK);
}
