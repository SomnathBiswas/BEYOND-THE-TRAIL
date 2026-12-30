import * as T from "three";
import { grain } from "./surface.ts";

// Facets share the same displacement along every edge.
export const crag = new T.IcosahedronGeometry(0.5, 1);
const vertices = crag.attributes.position;
for (let i = 0; i < vertices.count; i++) {
  const x = vertices.getX(i),
    y = vertices.getY(i),
    z = vertices.getZ(i);
  const chip = 0.97 + 0.08 * Math.sin(x * 18 + y * 9 + z * 23);
  vertices.setXYZ(
    i,
    Math.tanh(x * 3) * 0.53 * chip,
    Math.tanh(y * 3) * 0.53 * chip,
    Math.tanh(z * 3) * 0.53 * chip,
  );
}
crag.computeVertexNormals();
export const stone = new T.MeshLambertMaterial({ flatShading: true });
stone.onBeforeCompile = (s) => {
  s.uniforms.grain = { value: grain };
  s.vertexShader =
    "varying vec3 rockPos;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nrockPos=(instanceMatrix*vec4(position,1.)).xyz;",
    );
  s.fragmentShader =
    "varying vec3 rockPos;uniform sampler2D grain;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec2 st=vec2(rockPos.x+.67*rockPos.z,rockPos.y+.23*rockPos.z-.12*rockPos.x);
 vec3 mottling=texture2D(grain,st*.11).rgb;
 vec3 flecks=texture2D(grain,(st+rockPos.zx*.45)*.59).rgb;
 float seam=fract(st.y*1.38+mottling.r*.65+flecks.r*.09);
 float fissure=1.-smoothstep(.012,.065,abs(seam-.5));
 diffuseColor.rgb*=.52+.58*mottling.r+.34*flecks.b+.14*flecks.g-.32*fissure+.15*smoothstep(.55,.62,seam);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.44,.39),.23*smoothstep(.62,.8,mottling.b));`,
    );
};

// One shared mesh per plant type, with darker roots and sunlit tips.
export function plant(kind: "pine" | "grass" | "crown") {
  const positions: number[] = [],
    colors: number[] = [];
  let seed = 135;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function vertex(a: number, r: number, h: number, t: number) {
    positions.push(Math.cos(a) * r, h, Math.sin(a) * r);
    colors.push(t, t, t * 0.93);
  }
  if (kind === "grass") {
    for (let i = 0; i < 32; i++) {
      const a = i * 2.4,
        r = rand() * 0.39,
        h = 0.43 + rand() * 0.62 - r * 0.56,
        w = 0.016 + rand() * 0.016;
      const tip = r + 0.08 + rand() * 0.23;
      const edge = (side: number) =>
        vertex(a + (side * w) / (r + 0.035), r, -0.09, 0.21);
      const mid = (side: number) =>
        vertex(a + (side * w * 0.6) / (r + 0.09), r + 0.074, h * 0.66, 0.84);
      edge(1);
      edge(-1);
      mid(1);
      mid(1);
      edge(-1);
      mid(-1);
      mid(1);
      mid(-1);
      vertex(a, tip, h, 1.34);
    }
  } else {
    const pine = kind === "pine";
    for (let j = 0; j < 7; j++) {
      const t = j / 7;
      const width = pine
        ? 0.5 * (1 - t * 0.86)
        : 0.5 * Math.sin(0.5 + t * 2.63);
      for (let i = 0; i < 11; i++) {
        const a = (i * Math.PI * 2) / 11 + j * 2.4,
          r = width * (0.73 + rand() * 0.32),
          y = 0.13 + t * 0.74 + rand() * 0.065;
        const shade = 0.54 + t * 0.5 + rand() * 0.25;
        for (let k = -2; k < 2; k++) {
          const edge = (m: number) =>
            vertex(
              a + m * 0.19,
              r * (1 - 0.09 * Math.abs(m) + rand() * 0.09),
              y + (m % 2 === 0 ? 0.058 : 0),
              shade,
            );
          vertex(a, 0.014, y + 0.22, 0.29 + t * 0.45);
          edge(k);
          edge(k + 1);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
