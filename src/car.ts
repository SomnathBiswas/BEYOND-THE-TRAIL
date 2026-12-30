import { buildHelmet } from "./helmet.ts";
import { motocross } from "./motocross.ts";
import { graphics } from "./livery.ts";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Save } from "./data";
const black = 0x20232a,
  tire = 0x191922,
  silver = 0xadb7b8,
  glass = 0x274257;
function batch(g: T.Group) {
  let geos = g.children
    .filter((m) => m instanceof T.Mesh)
    .map((m) => {
      m.updateMatrix();
      let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      geo.applyMatrix4(m.matrix);
      geo.deleteAttribute("uv");
      let colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3)
        m.material.color.toArray(colors, i);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      return geo;
    });
  g.clear();
  let m = new T.Mesh(
    mergeGeometries(geos),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
  );
  m.castShadow = true;
  g.add(m);
  return m;
}
export function car(p: Save) {
  let root = new T.Group(),
    body = new T.Group(),
    target = body,
    k = p.car,
    bike = k === 1 || k === 5,
    small = bike || k === 2,
    bug = k === 4,
    pick = k === 3,
    big = k === 6,
    c = p.color;
  let r = big ? 0.81 : bike ? 0.39 : small ? 0.34 : 0.49,
    L = small ? 0.78 : pick ? 1.65 : 1.32,
    W = bike ? 0 : small ? 0.58 : big ? 1.28 : 0.99;
  function part(
    geo: T.BufferGeometry,
    color: string | number,
    x: number,
    y: number,
    z: number,
  ) {
    let m = new T.Mesh(geo, new T.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    target.add(m);
    return m;
  }
  function box(
    color: string | number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    a = 0,
    round = 0,
  ) {
    let m = part(
      round
        ? new RoundedBoxGeometry(w, h, l, 1, round)
        : new T.BoxGeometry(w, h, l),
      color,
      x,
      y,
      z,
    );
    m.rotation.x = a;
    return m;
  }
  function cyl(
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    front = false,
  ) {
    let m = part(new T.CylinderGeometry(r, r, h, 20), color, x, y, z);
    if (front) m.rotation.x = Math.PI / 2;
    else m.rotation.z = Math.PI / 2;
  }
  type Point = [number, number, number];
  function tube(
    color: number | string,
    start: Point,
    end: Point,
    radius: number,
  ) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end);
    const center = a.clone().lerp(b, 0.5);
    const bar = part(
      new T.CylinderGeometry(radius, radius, a.distanceTo(b), 8),
      color,
      center.x,
      center.y,
      center.z,
    );
    bar.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      b.sub(a).normalize(),
    );
  }
  const gold = 0xffb62f,
    cream = 0xfff1d0;
  const rider = new T.Group();
  let wheels: T.Group[] = [];
  function wheel(x: number, y: number, z: number) {
    let g = (target = new T.Group()),
      w = big ? 0.72 : bike ? 0.19 : 0.41;
    if (bike) {
      for (const [radius, thickness, color] of [
        [0.31, 0.077, tire],
        [0.237, 0.018, silver],
        [0.258, 0.011, gold],
      ]) {
        part(
          new T.TorusGeometry(radius, thickness, 8, 28),
          color,
          0,
          0,
          0,
        ).rotation.y = Math.PI / 2;
      }
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8;
        tube(
          silver,
          [i % 2 ? 0.045 : -0.045, 0, 0],
          [0, 0.235 * Math.cos(angle), 0.235 * Math.sin(angle)],
          0.008,
        );
      }
      cyl(black, 0, 0, 0, 0.075, 0.15);
      if (k === 1) {
        const x = z < 0 ? 0.072 : -0.094;
        part(
          new T.TorusGeometry(0.105, 0.014, 6, 24),
          silver,
          x,
          0,
          0,
        ).rotation.y = Math.PI / 2;
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4;
          tube(
            silver,
            [x, 0.04 * Math.cos(a), 0.04 * Math.sin(a)],
            [x, 0.105 * Math.cos(a + 0.21), 0.105 * Math.sin(a + 0.21)],
            0.009,
          );
        }
        cyl(gold, x, 0, 0, 0.051, 0.016);
      } else cyl(silver, 0.055, 0, 0, 0.121, 0.015);
    } else {
      cyl(tire, 0, 0, 0, r * 0.966, w);
      for (let a of [-1, 1]) {
        cyl(silver, a * w * 0.51, 0, 0, r * 0.59, 0.024);
        cyl(black, a * w * 0.55, 0, 0, r * 0.47, 0.03);
        cyl(silver, a * w * 0.6, 0, 0, r * 0.16, 0.035);
        for (let i = 0; i < 6; i++)
          cyl(
            silver,
            a * w * 0.6,
            r * 0.34 * Math.cos(i * 1.047),
            r * 0.34 * Math.sin(i * 1.047),
            r * 0.052,
            0.025,
          );
      }
    }
    if (k === 1) {
      for (let j = 0; j < 30; j++)
        for (let side = -1; side <= 1; side++) {
          const a = ((j + (side ? 0.5 : 0)) * Math.PI) / 15,
            rad = side ? 0.36 : 0.38;
          box(
            0x2c3034,
            0.053 * side,
            rad * Math.cos(a),
            rad * Math.sin(a),
            0.047,
            0.03,
            0.045,
            a,
          );
        }
    } else
      for (let i = 0; i < 24; i++) {
        let a = (i * Math.PI) / 12;
        box(
          0x292933,
          0,
          r * 0.965 * Math.cos(a),
          r * 0.965 * Math.sin(a),
          w * 1.06,
          r * 0.09,
          r * 0.17,
          a,
        );
      }
    batch(g);
    g.position.set(x, y, z);
    target = body;
    return g;
  }
  for (let z of [-L, L])
    for (let x of bike ? [0] : [-W, W]) wheels.push(wheel(x, r, z));
  let h = r + (big ? 0.41 : 0.05);
  // Open double wishbones and angled dampers on the exposed axles.
  if (bug || big || k === 2) {
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const hub: Point = [side * W, r, end * L];
        for (const offset of [-0.28, 0.28])
          tube(black, [0, h, end * L + offset], hub, 0.062);
        const mount: Point = [
          side * W * 0.52,
          h + (big ? 0.57 : 0.38),
          end * L * 0.81,
        ];
        tube(silver, hub, mount, 0.045);
        tube(
          gold,
          mount,
          [side * W * 0.77, (mount[1] + r) / 2, end * L * 0.91],
          0.078,
        );
      }
  }
  if (bug) {
    box(black, 0, 0.45, 0, 1.38, 0.23, 2.76, 0, 0.09);
    box(c, 0, 0.81, -1.16, 1.28, 0.29, 1.23, -0.23, 0.12);
    box(black, 0, 0.97, -1.16, 0.45, 0.045, 1.13, -0.23);
    box(black, 0, 1.82, 0, 1.55, 0.095, 1.17, 0, 0.04);
    box(silver, 0, 0.79, 1.24, 1.06, 0.61, 0.71, 0, 0.1);
    for (let j = 0; j < 5; j++)
      box(black, 0, 0.68 + j * 0.078, 1.6, 0.88, 0.045, 0.07);
    for (const side of [-1, 1]) {
      const x = 0.73 * side;
      box(c, x, 0.73, 0, 0.14, 0.48, 1.84, -0.08, 0.055);
      if (!p.livery) box(cream, x * 1.1, 0.77, 0, 0.019, 0.074, 1.57, -0.08);
      tube(black, [x, 0.54, -1.67], [x, 1.8, -0.51], 0.058);
      tube(black, [x, 1.8, 0.48], [x, 0.57, 1.8], 0.061);
      tube(c, [x, 1.8, 0.48], [x, 0.52, 0.59], 0.067);
      tube(black, [x, 1.8, 0.48], [-x, 0.65, 0.6], 0.043);
      tube(black, [x, 1.8, -0.51], [x, 1.8, 0.48], 0.054);
      tube(black, [x, 0.98, 0.59], [x, 0.56, -0.8], 0.041);
      box(black, side * 0.36, 1.04, 0.29, 0.56, 0.94, 0.24, -0.18, 0.1);
      box(c, side * 0.36, 1.36, 0.22, 0.39, 0.09, 0.24, -0.18);
      box(black, side * 0.36, 0.69, -0.08, 0.54, 0.18, 0.63, 0, 0.07);
      cyl(silver, side * 0.43, 0.54, 1.74, 0.124, 0.46, true);
      cyl(tire, side * 0.43, 0.54, 1.98, 0.089, 0.025, true);
      cyl(cream, side * 0.47, 0.74, -1.78, 0.116, 0.14, true);
      for (const x of [0.16, 0.46]) {
        cyl(black, side * x, 1.97, -0.47, 0.135, 0.17, true);
        cyl(cream, side * x, 1.97, -0.56, 0.105, 0.02, true);
      }
      for (const end of [-1, 1])
        tube(black, [x, 0.55, end * 1.34], [x, 0.92, end * 1.99], 0.049);
    }
    for (const end of [-1, 1])
      tube(black, [-0.83, 0.92, end * 1.99], [0.83, 0.92, end * 1.99], 0.06);
    if (p.spare) {
      const spare = wheel(0, 1.23, 1.31);
      spare.rotation.set(0, 0, Math.PI / 2);
      root.add(spare);
    }
  } else if (!small) {
    box(black, 0, h, 0, 1.62, 0.32, 2 * L + 0.8);
    box(c, 0, h + 0.38, 0, 1.97, 0.68, 2 * L + 1.26, 0, 0.13);
    const cab = pick || big ? -0.39 : 0.41,
      len = pick || big ? 1.87 : 2.92;
    box(glass, 0, h + 1.08, cab, 1.79, 0.84, len, 0, 0.16);
    box(black, 0, h + 1.52, cab, 1.98, 0.16, len + 0.08, 0, 0.07);
    if (pick || big) {
      const bed = L + 0.63 - 0.56;
      box(black, 0, h + 0.72, 0.56 + bed / 2, 1.84, 0.07, bed);
      for (let i = -4; i <= 4; i++)
        box(0x41464a, i * 0.18, h + 0.77, 0.56 + bed / 2, 0.06, 0.05, bed);
      box(c, 0, h + 0.86, L + 0.56, 1.89, 0.37, 0.14);
      box(black, 0, h + 0.89, L + 0.64, 0.41, 0.08, 0.04);
      for (const side of [-1, 1]) {
        box(c, 0.91 * side, h + 0.86, 0.56 + bed / 2, 0.15, 0.38, bed);
        box(black, 0.91 * side, h + 1.07, 0.56 + bed / 2, 0.17, 0.065, bed);
        tube(
          silver,
          [0.76 * side, h + 1.44, 0.6],
          [0.76 * side, h + 1.04, 1.3],
          0.053,
        );
        box(cream, 0.986 * side, h + 0.47, 0, 0.025, 0.105, 2 * L + 1.02);
        if (big) {
          tube(
            silver,
            [side * 0.96, h + 0.62, 0.78],
            [side * 0.96, h + 1.97, 0.78],
            0.102,
          );
          for (let j = 0; j < 3; j++)
            cyl(
              silver,
              side * (0.19 + 0.26 * j),
              h + 1.71,
              -1.23,
              0.118,
              0.21,
              true,
            );
        }
      }
    }
    for (let a of [-1, 1]) {
      for (let b of [-1, 1]) {
        box(black, a * W, h + 0.47, b * L, 0.46, 0.22, 1.33, 0, 0.1);
        box(
          c,
          a * 0.86,
          h + 1.1,
          cab + b * (len / 2 - 0.08),
          0.135,
          0.87,
          0.15,
        );
        box(black, 0, h - 0.04, b * (L + 0.68), 2.16, 0.23, 0.24, 0, 0.07);
        box(silver, a * 0.7, h - 0.04, b * (L + 0.82), 0.25, 0.14, 0.08);
      }
      box(black, a * 0.9, h + 1.1, cab, 0.09, 0.85, 0.105);
      box(
        black,
        a * 1.08,
        h + 1.03,
        cab - len * 0.38,
        0.29,
        0.21,
        0.19,
        0,
        0.05,
      );
      box(silver, a, a * 0 + h + 0.61, cab, 0.06, 0.06, 0.25);
      box(black, a * 1.01, h - 0.14, 0, 0.25, 0.1, 1.45);
      box(0xff2411, a * 0.8, h + 0.42, L + 0.64, 0.25, 0.31, 0.08);
      box(0xffad31, a * 0.8, h + 0.53, L + 0.69, 0.21, 0.06, 0.04);
      cyl(0xfff1ba, a * 0.72, h + 0.4, -L - 0.64, 0.175, 0.08, true);
    }
    for (let i = -3; i <= 3; i++)
      box(black, i * 0.15, h + 0.38, -L - 0.637, 0.077, 0.35, 0.05);
    box(0xffd376, 0, h + 0.15, L + 0.65, 0.51, 0.16, 0.055);
    if (p.rack) {
      for (let a of [-1, 1])
        box(black, a * 0.78, h + 1.7, cab, 0.075, 0.16, len * 0.88);
      for (let i = -2; i <= 2; i++)
        box(black, 0, h + 1.66, cab + i * len * 0.2, 1.72, 0.07, 0.08);
      box(0x796043, 0, h + 1.87, cab, 0.99, 0.36, 1.22, 0, 0.09);
      for (let i of [-1, 1])
        box(black, i * 0.32, h + 1.88, cab, 0.07, 0.38, 1.24);
    }
    if (p.spare && !pick) {
      let spare = wheel(0, h + 0.81, L + 0.88);
      spare.rotation.y = Math.PI / 2;
      root.add(spare);
    }
  } else if (k === 1) {
    motocross(body, rider, c);
    batch(rider);
    rider.children[0].position.y = -1;
    rider.position.y = 1;
    rider.name = "Rider";
    const helmet = new T.Group();
    buildHelmet(helmet);
    batch(helmet);
    helmet.name = "Helmet";
    helmet.position.set(0, 0.79, -0.124);
    rider.add(helmet);
    root.add(rider);
  } else {
    if (bike) {
      box(c, 0, 0.91, -0.79, 0.24, 0.086, 0.68, -0.12, 0.039);
      box(c, 0, 0.93, 0.64, 0.32, 0.095, 0.68, 0.18, 0.04);
      box(c, 0, 0.94, -0.26, 0.45, 0.37, 0.58, -0.23, 0.14);
      cyl(black, 0, 0.54, 0, 0.208, 0.44);
      for (const side of [-1, 1]) {
        const x = side * 0.12;
        tube(gold, [x, r, -L], [x, 1.18, -0.49], 0.043);
        tube(black, [x, r, L], [x, 0.55, -0.22], 0.048);
        tube(c, [x, 0.55, -0.22], [x, 0.94, 0.49], 0.043);
        cyl(silver, side * 0.23, 0.54, 0, 0.138, 0.032);
        tube(silver, [x, 0.52, 0.13], [side * 0.22, 0.83, 0.86], 0.059);
        cyl(black, side * 0.22, 0.83, 0.86, 0.047, 0.065, true);
        if (k === 5) {
          box(0x596367, side * 0.381, 0.87, 0.59, 0.32, 0.48, 0.59, 0, 0.064);
          box(silver, side * 0.381, 1.09, 0.59, 0.34, 0.076, 0.61);
          box(gold, side * 0.38, 0.93, 0.891, 0.21, 0.047, 0.02);
          tube(
            black,
            [side * 0.31, 1.16, -0.54],
            [side * 0.43, 1.39, -0.61],
            0.014,
          );
          box(glass, side * 0.43, 1.39, -0.61, 0.15, 0.097, 0.05, 0, 0.02);
        }
      }
      if (k === 5) {
        box(glass, 0, 1.29, -0.76, 0.54, 0.47, 0.075, 0.29);
        box(black, 0, 1.17, 0.81, 0.65, 0.48, 0.47, 0, 0.08);
        box(silver, 0, 1.36, 0.81, 0.67, 0.09, 0.49);
        box(0xe34d31, 0, 1.24, 1.05, 0.48, 0.048, 0.019);
      }
    } else {
      box(black, 0, 0.64, -0.8, 1.04, 0.42, 0.29, 0, 0.09);
      for (const side of [-1, 1]) {
        box(cream, side * 0.35, 0.71, -0.95, 0.24, 0.105, 0.048);
        box(black, side * 0.55, 0.45, 0, 0.38, 0.107, 0.82);
        tube(
          silver,
          [side * 0.55, 0.34, -0.94],
          [side * 0.55, 0.74, -1.08],
          0.044,
        );
        for (const end of [-1, 1]) {
          tube(
            black,
            [side * 0.54, 0.94, 0.58 * end],
            [side * 0.54, 0.94, 1.05 * end],
            0.032,
          );
          for (let j = 0; j < 4; j++)
            box(black, 0, 0.94, end * (0.58 + j * 0.15), 1.14, 0.052, 0.062);
        }
      }
      tube(silver, [-0.55, 0.74, -1.08], [0.55, 0.74, -1.08], 0.043);
    }
    box(c, 0, 0.65, 0, bike ? 0.39 : 0.63, 0.42, 1.51, 0.12, 0.14);
    box(black, 0, 0.91, 0.27, 0.42, 0.15, 0.94);
    for (let a of [-1, 1]) {
      target = rider;
      tube(0x243547, [a * 0.21, 1.49, -0.04], [a * 0.34, 1.24, -0.27], 0.092);
      tube(cream, [a * 0.34, 1.24, -0.27], [a * 0.38, 1.15, -0.55], 0.074);
      box(black, a * 0.38, 1.15, -0.55, 0.146, 0.135, 0.15, 0, 0.05);
      box(
        black,
        a * (bike ? 0.26 : 0.42),
        0.55,
        -0.045,
        0.18,
        0.23,
        0.34,
        0,
        0.049,
      );
      box(black, a * (bike ? 0.23 : 0.39), 0.8, 0.04, 0.17, 0.64, 0.23, 0.36);

      target = body;
      if (!bike)
        for (let b of [-1, 1])
          box(c, a * 0.55, 0.8, b * 0.72, 0.45, 0.13, 0.88, 0, 0.06);
    }
    target = rider;
    box(c, 0, 1.29, 0.03, 0.53, 0.65, 0.35, -0.22, 0.12);
    box(0xffecd7, 0, 1.83, -0.09, 0.49, 0.5, 0.54, 0, 0.19);
    box(glass, 0, 1.84, -0.26, 0.51, 0.2, 0.29, 0, 0.08);
    box(black, 0, 1.83, -0.085, 0.5, 0.127, 0.55, 0, 0.055);
    box(c, 0, 1.995, -0.38, 0.51, 0.047, 0.33, 0.13, 0.021);
    box(0x273943, 0, 1.32, 0.222, 0.38, 0.48, 0.17, -0.22, 0.078);
    box(cream, 0, 1.35, 0.31, 0.29, 0.063, 0.022, -0.22);
    batch(rider);
    rider.children[0].position.y = -1;
    rider.position.y = 1;
    root.add(rider);
    target = body;
    box(black, 0, 1.15, -0.55, 1, 0.07, 0.07);
    box(0xffffdc, 0, 1, -0.77, 0.22, 0.2, 0.12);
    box(0xff2222, 0, 0.85, 0.77, 0.18, 0.09, 0.09);
  }
  const paint = batch(body);
  const decal = graphics(p.livery, k);
  const panel = new T.Vector4(
    bike ? 0.94 : small ? 0.65 : bug ? 0.73 : h + 0.38,
    bike ? 0.35 : small ? 0.38 : bug ? 0.43 : 0.62,
    bike ? 0.8 : small ? 1.37 : bug ? 1.74 : 2.55,
    bike ? -0.26 : 0,
  );
  const mud = { value: 0 };
  paint.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      mud,
      decal: { value: decal },
      panel: { value: panel },
      basePaint: { value: new T.Color(c) },
      styleId: { value: p.livery },
    });
    shader.vertexShader =
      "varying vec3 partPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npartPos=position;",
      );
    shader.fragmentShader =
      "varying vec3 partPos;uniform float mud,styleId;uniform sampler2D decal;uniform vec4 panel;uniform vec3 basePaint;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
bool coated=distance(diffuseColor.rgb,basePaint)<.007;
 vec2 uvD=vec2(.5-sign(partPos.x)*(partPos.z-panel.w)/panel.z,.5+(partPos.y-panel.x)/panel.y);
 vec4 badge=texture2D(decal,uvD);
 if(coated && styleId>.5){
 if(abs(uvD.x-.5)<.5&&abs(uvD.y-.5)<.5)diffuseColor.rgb=mix(diffuseColor.rgb,badge.rgb,badge.a);
 else if(abs(partPos.z-panel.w)>panel.z*.48){
 float band=abs(partPos.x)/panel.y;
 if(band<.22) diffuseColor.rgb=vec3(.008,.017,.025);
 if(abs(band-.28)<.022)diffuseColor.rgb=vec3(1.,.91,.72);
 }}
 float fleck=fract(sin(dot(floor(partPos*23.),vec3(18.3,31.7,5.1)))*15634.8);
    float dirt=mud*(1.-smoothstep(.28,1.28,partPos.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.063,.022),.85*smoothstep(fleck,fleck+.09,dirt));`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 if(coated)roughnessFactor=mix(.24,.88,dirt);`,
        );
  };
  root.add(body, ...wheels);
  let brake = new T.MeshBasicMaterial({ color: 0xff2211 });
  for (let i of small ? [0] : [-1, 1]) {
    let l = new T.Mesh(
      new T.BoxGeometry(small ? 0.18 : 0.22, k === 1 ? 0.047 : 0.11, 0.04),
      brake,
    );
    l.position.set(
      i * 0.8,
      k === 1 ? 1.052 : small ? 0.85 : h + 0.38,
      k === 1 ? 1.015 : small ? 0.83 : L + 0.7,
    );
    body.add(l);
  }
  return { decal, mud, root, body, rider, wheels, r, L, W, brake };
}
