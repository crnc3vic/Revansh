import { BackSide, Color, DoubleSide, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";

/**
 * The print. Flat inks, shade made of dots, and a dark line around every figure, like a match-day
 * programme from an old press. No lights and no shadow map, so it costs little on a TV.
 */
export const INK = "#17302f";
export const PAPER = "#f6ead0";

/** Shared by every material: seconds, height of the picture in pixels, and how loud the crowd is. */
export const press = {
  time: { value: 0 },
  height: { value: 1080 },
  roar: { value: 0 },
};

const DOTS = /* glsl */ `
  uniform float height;
  /** 1 inside a printed dot. The dots grow with the shade. */
  float dots(float shade) {
    vec2 p = gl_FragCoord.xy * (1080.0 / height) / 7.0;
    p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p;
    float d = length(fract(p) - 0.5);
    float r = sqrt(clamp(shade, 0.0, 1.0)) * 0.72;
    return 1.0 - smoothstep(r - 0.09, r + 0.09, d);
  }
`;

const PLACE = /* glsl */ `
  mat4 place = modelMatrix;
  #ifdef USE_INSTANCING
    place = modelMatrix * instanceMatrix;
  #endif
`;

/** Solid things. `spots` draws the patches of a football, `bob` lets a crowd jump. */
export function ink(options: { color?: string; vertexColors?: boolean; spots?: boolean; bob?: boolean } = {}) {
  return new ShaderMaterial({
    vertexColors: options.vertexColors ?? false,
    defines: { ...(options.spots ? { SPOTS: 1 } : {}), ...(options.bob ? { BOB: 1 } : {}) },
    uniforms: {
      ...press,
      tint: { value: new Color(options.color ?? "#ffffff") },
      dark: { value: new Color(INK) },
      sun: { value: new Vector3(-0.45, 0.75, 0.5).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float time, roar;
      uniform vec3 tint;
      varying vec3 vColor2, vNormal2, vLocal;
      void main() {
        ${PLACE}
        vColor2 = tint;
        #ifdef USE_COLOR
          vColor2 *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor2 *= instanceColor;
        #endif
        // Right for stretched parts too, which a plain rotation is not.
        mat3 turn = mat3(place);
        vNormal2 = turn * (normal / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2])));
        vLocal = position;
        vec4 world = place * vec4(position, 1.0);
        #ifdef BOB
          float phase = fract(sin(place[3].x * 12.9 + place[3].y * 78.2) * 43758.5);
          world.y += abs(sin(time * (5.0 + phase * 4.0) + phase * 6.3)) * (0.04 + roar * 0.42);
        #endif
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      ${DOTS}
      uniform vec3 sun, dark;
      varying vec3 vColor2, vNormal2, vLocal;
      void main() {
        vec3 paint = vColor2;
        #ifdef SPOTS
          vec3 v = abs(normalize(vLocal));
          float g = 1.618;
          float near = max(max(dot(v, vec3(0.0, 1.0, g)), dot(v, vec3(1.0, g, 0.0))), dot(v, vec3(g, 0.0, 1.0))) / 1.902;
          paint = mix(paint, dark, smoothstep(0.925, 0.94, near));
        #endif
        float light = dot(normalize(vNormal2), sun);
        float shade = smoothstep(0.35, -0.75, light) * 0.8;
        gl_FragColor = vec4(mix(paint, paint * 0.42 + dark * 0.16, dots(shade)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** The dark line around figures: the same parts, a little fatter and inside out. */
export function outline(width = 0.035): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    uniforms: { dark: { value: new Color(INK) }, width: { value: width } },
    vertexShader: /* glsl */ `
      uniform float width;
      void main() {
        ${PLACE}
        mat3 turn = mat3(place);
        vec3 n = normalize(turn * (normal / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2]))));
        vec4 world = place * vec4(position, 1.0);
        // Hidden instances have no size, and must not turn into a dot of outline.
        world.xyz += n * width * step(0.0001, dot(turn[0], turn[0]));
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 dark;
      void main() {
        gl_FragColor = vec4(dark, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Shadows are only dots, so they need no blending. */
export function shadow(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...press, dark: { value: new Color("#24513f") } },
    vertexShader: /* glsl */ `
      varying vec2 vUv2;
      void main() {
        ${PLACE}
        vUv2 = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * viewMatrix * place * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${DOTS}
      uniform vec3 dark;
      varying vec2 vUv2;
      void main() {
        if (dots((1.0 - length(vUv2)) * 1.1) < 0.5) discard;
        gl_FragColor = vec4(dark, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Mown stripes and painted lines. The plane lies in world metres. */
export function grass(halfWidth: number, spot: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      ...press,
      a: { value: new Color("#6fae74") },
      b: { value: new Color("#5d9d68") },
      line: { value: new Color(PAPER) },
      dark: { value: new Color("#3f7f58") },
      box: { value: new Vector2(halfWidth, spot) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      ${DOTS}
      uniform vec3 a, b, line, dark;
      uniform vec2 box;
      varying vec3 vWorld;
      float stroke(float d, float half_) {
        float w = fwidth(d);
        return 1.0 - smoothstep(half_ - w * 0.5, half_ + w, abs(d));
      }
      void main() {
        float x = abs(vWorld.x), z = vWorld.z;
        float band = step(0.5, fract(z / 4.4 + 0.25));
        vec3 paint = mix(a, b, band);
        paint = mix(paint, dark, dots(smoothstep(6.0, 17.0, x) * 0.6 + band * 0.05) * 0.6);
        float s = stroke(z, 0.07);
        float front = 5.5, wide = box.x + 2.6;
        s = max(s, stroke(z - front, 0.06) * step(x, wide));
        s = max(s, stroke(x - wide, 0.06) * step(0.0, z) * step(z, front));
        s = max(s, 1.0 - smoothstep(0.2, 0.24, length(vec2(vWorld.x, z - box.y) * vec2(1.0, 0.8))));
        gl_FragColor = vec4(mix(paint, line, s), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** The net. `hit` is where a ball sits in it, and how deep it pushes. */
export function net(): ShaderMaterial & { uniforms: { hit: { value: Vector4 } } } {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { hit: { value: new Vector4() }, line: { value: new Color("#fffaf0") } },
    vertexShader: /* glsl */ `
      uniform vec4 hit;
      varying vec2 vUv2;
      void main() {
        vUv2 = uv;
        vec3 p = position;
        float d = distance(p.xy, hit.xy);
        p.z -= hit.w * exp(-d * d * 0.7) * smoothstep(-0.2, -1.5, p.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 line;
      varying vec2 vUv2;
      void main() {
        vec2 g = abs(fract(vUv2 / 0.3) - 0.5) * 0.3;
        vec2 w = fwidth(vUv2);
        vec2 s = 1.0 - smoothstep(vec2(0.012), vec2(0.012) + w * 1.2, 0.15 - g);
        gl_FragColor = vec4(line, max(s.x, s.y) * 0.85);
        #include <colorspace_fragment>
      }
    `,
  }) as ShaderMaterial & { uniforms: { hit: { value: Vector4 } } };
}
