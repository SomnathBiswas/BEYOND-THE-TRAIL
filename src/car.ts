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
  let wheels: T.Group[] = [];
  function wheel(x: number, y: number, z: number) {
    let g = (target = new T.Group()),
      w = big ? 0.72 : bike ? 0.19 : 0.41;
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
  if (!small) {
    box(black, 0, h, 0, 1.62, 0.32, 2 * L + 0.8);
    box(
      c,
      0,
      h + 0.38,
      0,
      bug ? 1.53 : 1.97,
      bug ? 0.42 : 0.68,
      2 * L + 1.26,
      0,
      0.13,
    );
    let cab = pick ? -0.39 : bug ? 0.05 : 0.41,
      len = pick ? 1.87 : bug ? 1.78 : 2.92;
    if (!bug) box(glass, 0, h + 1.08, cab, 1.79, 0.84, len, 0, 0.16);
    if (bug) {
      for (let a of [-1, 1]) {
        box(black, a * 0.44, h + 1.01, 0.35, 0.56, 0.78, 0.21, -0.15, 0.1);
        for (let b of [-1, 1])
          box(
            black,
            a * 0.81,
            h + 1.12,
            cab + b * 0.96,
            0.12,
            1.35,
            0.12,
            b * 0.45,
          );
      }
      box(black, 0, h + 1.6, 0, 1.84, 0.1, 1.53);
    } else box(black, 0, h + 1.52, cab, 1.98, 0.16, len + 0.08, 0, 0.07);
    if (pick) box(black, 0, h + 0.72, 1.33, 1.68, 0.07, 1.38);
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
    if (p.rack && !bug) {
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
  } else {
    if (k === 5) {
      box(glass, 0, 1.29, -0.76, 0.54, 0.47, 0.075, 0.29);
      box(black, 0, 1.17, 0.81, 0.65, 0.55, 0.47, 0, 0.08);
    }
    box(c, 0, 0.65, 0, bike ? 0.39 : 1.21, 0.42, 1.51, 0.12, 0.14);
    box(black, 0, 0.91, 0.27, 0.42, 0.15, 0.94);
    for (let a of [-1, 1]) {
      box(silver, a * 0.12, 0.75, -0.64, 0.06, 0.96, 0.07, 0.3);
      box(black, a * 0.23, 0.8, 0.04, 0.17, 0.64, 0.23, 0.36);
      box(0x344259, a * 0.21, 1.28, -0.26, 0.15, 0.16, 0.64, 0.4);
      if (!bike)
        for (let b of [-1, 1])
          box(c, a * 0.55, 0.8, b * 0.72, 0.45, 0.13, 0.88, 0, 0.06);
      if (k === 5) box(0x7c755c, a * 0.34, 0.88, 0.56, 0.28, 0.5, 0.58);
    }
    box(c, 0, 1.29, 0.03, 0.53, 0.65, 0.35, -0.22, 0.12);
    box(0xffecd7, 0, 1.83, -0.09, 0.49, 0.5, 0.54, 0, 0.19);
    box(glass, 0, 1.84, -0.26, 0.51, 0.2, 0.29, 0, 0.08);
    box(black, 0, 1.15, -0.55, 1, 0.07, 0.07);
    box(0xffffdc, 0, 1, -0.77, 0.22, 0.2, 0.12);
    box(0xff2222, 0, 0.85, 0.77, 0.18, 0.09, 0.09);
  }
  batch(body);
  root.add(body, ...wheels);
  let brake = new T.MeshBasicMaterial({ color: 0xff2211 });
  for (let i of small ? [0] : [-1, 1]) {
    let l = new T.Mesh(
      new T.BoxGeometry(small ? 0.18 : 0.22, 0.11, 0.04),
      brake,
    );
    l.position.set(i * 0.8, small ? 0.85 : h + 0.38, small ? 0.83 : L + 0.7);
    body.add(l);
  }
  return { root, body, wheels, r, L, W, brake };
}
