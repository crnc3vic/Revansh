import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  type IUniform,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { POOL } from "../sim/rules.ts";
import { PAINT, smallTiles } from "./paint.ts";
import { merge, tint } from "./shapes.ts";

/** Height of the water below the top of the floor. */
export const WATER = -1.7;

/** The bathhouse around the pool. `time` moves the water. */
export function buildRoom(time: IUniform<number>): Group {
  const room = new Group();
  room.add(water(time), deck(), rim(), columns(), brass(), plants());
  return room;
}

function water(time: IUniform<number>): Mesh {
  const paint = new MeshPhongMaterial({ color: PAINT.water, shininess: 30, specular: "#0a1c20" });
  // Light that ripples across the bottom, made from a few folded waves.
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPool;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPool = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPool;\nuniform float time;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 p = vPool * 0.42;
        float web = 1.0;
        for (int i = 0; i < 3; i++) {
          p += vec2(sin(p.y * 1.3 + time * 0.55 + float(i) * 2.1), cos(p.x * 1.2 - time * 0.45 + float(i) * 1.3)) * 0.75;
          web = min(web, abs(sin(p.x) * cos(p.y)) + 0.06);
        }
        float shine = pow(1.0 - clamp(web * 1.9, 0.0, 1.0), 4.0);
        float edge = smoothstep(9.0, 16.0, length(vPool * vec2(0.6, 1.0)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.2, 0.25), edge * 0.6);
        diffuseColor.rgb += vec3(0.07, 0.24, 0.24) * shine;`,
      );
  };
  const mesh = new Mesh(new PlaneGeometry(POOL.x * 2, POOL.y * 2), paint);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = WATER;
  mesh.receiveShadow = true;
  return mesh;
}

function frame(outX: number, outZ: number, inX: number, inZ: number, round: number): ShapeGeometry {
  const box = (s: Shape, x: number, z: number, r: number) => {
    s.moveTo(-x + r, -z);
    s.lineTo(x - r, -z);
    s.quadraticCurveTo(x, -z, x, -z + r);
    s.lineTo(x, z - r);
    s.quadraticCurveTo(x, z, x - r, z);
    s.lineTo(-x + r, z);
    s.quadraticCurveTo(-x, z, -x, z - r);
    s.lineTo(-x, -z + r);
    s.quadraticCurveTo(-x, -z, -x + r, -z);
    return s;
  };
  const shape = box(new Shape(), outX, outZ, 0.01);
  shape.holes.push(box(new Shape(), inX, inZ, round));
  return new ShapeGeometry(shape, 10);
}

function deck(): Mesh {
  const map = smallTiles(PAINT.deck, "#7d705a", PAINT.navy, 8);
  map.repeat.set(1 / 6, 1 / 6);
  const mesh = new Mesh(frame(60, 40, POOL.x, POOL.y, 4), new MeshLambertMaterial({ map }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.2;
  mesh.receiveShadow = true;
  return mesh;
}

/** Rounded stone lip, and the inside wall of the pool below it. */
function rim(): Group {
  const group = new Group();
  const lip = new Mesh(
    frame(POOL.x + 1.1, POOL.y + 1.1, POOL.x - 0.25, POOL.y - 0.25, 4),
    new MeshPhongMaterial({ color: PAINT.coping, shininess: 40 }),
  );
  lip.rotation.x = -Math.PI / 2;
  lip.position.y = 0.42;
  lip.receiveShadow = true;
  const band = new Mesh(
    frame(POOL.x + 1.35, POOL.y + 1.35, POOL.x + 1.1, POOL.y + 1.1, 4),
    new MeshLambertMaterial({ color: PAINT.navy }),
  );
  band.rotation.x = -Math.PI / 2;
  band.position.y = 0.3;
  const side = new Mesh(
    merge([
      tint(new BoxGeometry(POOL.x * 2, 2.4, 0.3), PAINT.sea, 0, -0.8, -POOL.y + 0.1),
      tint(new BoxGeometry(0.3, 2.4, POOL.y * 2), PAINT.sea, -POOL.x + 0.1, -0.8, 0),
      tint(new BoxGeometry(0.3, 2.4, POOL.y * 2), PAINT.sea, POOL.x - 0.1, -0.8, 0),
      tint(new BoxGeometry(POOL.x * 2, 0.35, 0.34), PAINT.navy, 0, -0.35, -POOL.y + 0.12),
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  group.add(lip, band, side);
  return group;
}

/** Columns along the far side. They stand above the picture and throw their shadows into it. */
function columns(): Mesh {
  const parts: BufferGeometry[] = [];
  for (let i = -3; i <= 2; i++) {
    const x = i * 13 + 6.5;
    parts.push(tint(new CylinderGeometry(0.72, 0.85, 12, 14), PAINT.coping, x, 6.6, -21.6));
    for (const y of [0.9, 12.4]) parts.push(tint(new BoxGeometry(2.4, 0.9, 2.4), PAINT.coping, x, y, -21.6));
  }
  const mesh = new Mesh(merge(parts), new MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = true;
  return mesh;
}

function brass(): Mesh {
  const parts: BufferGeometry[] = [];
  const ladder = (x: number, z: number, turn: number) => {
    const place = new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
    for (const side of [0.6, -0.6]) {
      parts.push(
        tint(new TorusGeometry(0.75, 0.1, 8, 14, Math.PI).translate(0, 1, side), PAINT.brass).applyMatrix4(place),
      );
      parts.push(
        tint(new CylinderGeometry(0.1, 0.1, 2.8, 8).translate(0.75, -0.4, side), PAINT.brass).applyMatrix4(place),
      );
      parts.push(
        tint(new CylinderGeometry(0.1, 0.1, 0.9, 8).translate(-0.75, 0.6, side), PAINT.brass).applyMatrix4(place),
      );
    }
    for (const y of [-0.3, -1.1])
      parts.push(
        tint(
          new CylinderGeometry(0.08, 0.08, 1.2, 8).rotateX(Math.PI / 2).translate(0.75, y, 0),
          PAINT.brass,
        ).applyMatrix4(place),
      );
  };
  ladder(-POOL.x + 0.1, -6, 0);
  ladder(-POOL.x + 0.1, 7, 0);
  ladder(POOL.x - 0.1, -6, Math.PI);
  ladder(POOL.x - 0.1, 7, Math.PI);
  const mesh = new Mesh(
    merge(parts),
    new MeshPhongMaterial({ vertexColors: true, shininess: 110, specular: "#ffe2a0" }),
  );
  mesh.castShadow = true;
  return mesh;
}

function plants(): Mesh {
  const parts: BufferGeometry[] = [];
  const spots: [number, number, number][] = [
    [-28.5, -13, 1.25],
    [28.5, -13, 1.25],
    [-29, 1.5, 1],
    [29, 1.5, 1],
  ];
  for (const [x, z, size] of spots) {
    parts.push(
      tint(new CylinderGeometry(1.2 * size, 0.85 * size, 1.9 * size, 14), PAINT.clay, x, 0.95 * size + 0.2, z),
    );
    parts.push(
      tint(new CylinderGeometry(1.35 * size, 1.35 * size, 0.35 * size, 14), PAINT.clay, x, 1.9 * size + 0.2, z),
    );
    for (let i = 0; i < 11; i++) {
      const leaf = new SphereGeometry(1, 7, 5)
        .scale(1.9 * size, 0.12, 0.42 * size)
        .translate(1.7 * size, 0, 0)
        .rotateZ(0.95 - (i % 3) * 0.42)
        .rotateY(i * 2.4);
      parts.push(tint(leaf, i % 2 ? "#3f6b46" : "#55835a", x, 2.1 * size + 0.2, z));
    }
  }
  const mesh = new Mesh(merge(parts), new MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = true;
  return mesh;
}
