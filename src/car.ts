import { trackBelts } from "./belts.ts";
import { buildHelmet } from "./helmet.ts";
import { buildRide, windscreen } from "./motocross.ts";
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
    tracked = k === 7,
    c = p.color;
  let r = tracked ? 0.3 : big ? 0.81 : bike ? 0.39 : small ? 0.34 : 0.49,
    L = small ? 0.78 : tracked ? 1.94 : pick ? 1.95 : 1.32,
    W = bike ? 0 : small ? 0.58 : tracked ? 1.02 : big ? 1.28 : 0.99;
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
      w = tracked ? 0.41 : big ? 0.91 : bike ? 0.19 : 0.41;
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
      {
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
      }
    } else if (k === 2) {
      const casing = new T.TorusGeometry(0.241, 0.088, 10, 32);
      casing.scale(1, 1, 2.19);
      part(casing, tire, 0, 0, 0).rotation.y = Math.PI / 2;
      cyl(black, 0, 0, 0, 0.183, 0.279);
      for (const side of [-1, 1]) {
        const x = side * 0.146;
        part(
          new T.TorusGeometry(0.153, 0.018, 6, 22),
          silver,
          x,
          0,
          0,
        ).rotation.y = Math.PI / 2;
        cyl(silver, x, 0, 0, 0.058, 0.053);
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3;
          tube(
            0x687782,
            [x, 0, 0],
            [x, 0.149 * Math.cos(a), 0.149 * Math.sin(a)],
            0.021,
          );
          cyl(
            black,
            side * 0.174,
            0.038 * Math.cos(a),
            0.038 * Math.sin(a),
            0.009,
            0.012,
          );
        }
      }
    } else {
      cyl(tire, 0, 0, 0, r * 0.92, w * 0.91);
      for (const side of [-1, 1]) {
        const x = w * side * 0.47;
        part(
          new T.TorusGeometry(r * 0.72, r * 0.205, 8, 28),
          tire,
          x * 0.84,
          0,
          0,
        ).rotation.y = Math.PI / 2;
        part(
          new T.TorusGeometry(r * 0.48, r * 0.034, 6, 24),
          tracked ? gold : silver,
          x,
          0,
          0,
        ).rotation.y = Math.PI / 2;
        for (let j = 0; j < 7; j++) {
          const angle = (j * Math.PI * 2) / 7;
          tube(
            0x68737b,
            [x, 0, 0],
            [x, r * 0.47 * Math.cos(angle), r * 0.47 * Math.sin(angle)],
            r * 0.047,
          );
        }
        cyl(silver, x, 0, 0, r * 0.16, 0.068);
        cyl(black, x * 1.14, 0, 0, r * 0.09, 0.041);
      }
    }
    if (k === 2) {
      for (let j = 0; j < 22; j++)
        for (const side of [-1, 1]) {
          const a = ((j + 0.22 * side) * Math.PI) / 11;
          const tread = box(
            0x2b3037,
            side * 0.084,
            0.313 * Math.cos(a),
            0.313 * Math.sin(a),
            0.178,
            0.041,
            0.052,
            a,
          );
          tread.rotation.y = side * 0.39;
        }
    } else if (bike) {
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
    } else if (!tracked) {
      const n = big ? 17 : 23;
      for (let i = 0; i < n; i++)
        for (const side of [-1, 1]) {
          const a = (i * Math.PI * 2) / n;
          const lug = box(
            0x2c3038,
            side * w * 0.23,
            r * 0.95 * Math.cos(a),
            r * 0.95 * Math.sin(a),
            w * 0.592,
            r * 0.095,
            r * (big ? 0.144 : 0.12),
            a,
          );
          lug.rotateY(side * 0.46);
        }
    }
    batch(g);
    g.position.set(x, y, z);
    target = body;
    return g;
  }
  const axles = pick ? [-L, L, 0.84] : [-L, L];
  for (let z of axles)
    for (let x of bike ? [0] : [-W, W])
      wheels.push(wheel(x, tracked ? 0.84 : r, z));
  let h = r + (big ? 0.86 : 0.05);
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
  function seat(x: number, y: number, z: number) {
    box(black, x, y, z, 0.57, 0.17, 0.59, 0, 0.07);
    box(black, x, y + 0.36, z + 0.25, 0.58, 0.75, 0.17, 0.14, 0.08);
    box(black, x, y + 0.81, z + 0.31, 0.39, 0.25, 0.18, 0.13, 0.06);
    for (let a of [-1, 1])
      box(0x48515a, x + a * 0.185, y + 0.4, z + 0.14, 0.068, 0.57, 0.065, 0.14);
  }
  function led(y: number, z: number, width: number) {
    box(black, 0, y, z, width, 0.145, 0.14, 0, 0.03);
    for (let i = -5; i <= 5; i++)
      box(cream, (i * width) / 12, y, z - 0.074, width / 15, 0.069, 0.02);
  }
  function windowPane(
    y: number,
    z: number,
    w: number,
    height: number,
    angle: number,
  ) {
    let pane = new T.Mesh(
      new T.BoxGeometry(w, height, 0.024),
      new T.MeshStandardMaterial({
        color: 0x77a4b3,
        transparent: true,
        opacity: 0.38,
        roughness: 0.14,
        depthWrite: false,
      }),
    );
    pane.rotation.x = angle;
    pane.position.set(0, y, z);
    root.add(pane);
  }
  const tracks = tracked ? trackBelts(root) : null;
  if (tracked) {
    box(black, 0, 0.65, 0, 1.58, 0.28, 3.6, 0, 0.1);
    for (const a of [-1, 1]) {
      const x = 0.72 * a;
      seat(a * 0.34, 0.86, 0.63);
      for (const z of [-1.4, -0.84, -0.28, 0.28, 0.84, 1.4]) {
        cyl(tire, a * 1.02, 0.26, z, 0.177, 0.36);
        cyl(silver, a * 1.205, 0.26, z, 0.145, 0.035);
        cyl(black, a * 1.23, 0.26, z, 0.112, 0.02);
        for (let j = 0; j < 3; j++)
          box(silver, a * 1.244, 0.26, z, 0.02, 0.25, 0.024, (j * Math.PI) / 3);
        tube(black, [a * 1.18, 0.26, z], [a * 1.18, 0.7, z + 0.21], 0.042);
      }
      for (let z of [-1.2, 0, 1.2]) cyl(black, a * 1.02, 1, z, 0.134, 0.37);
      for (let y of [0.66, 0.89])
        tube(c, [a * 1.24, y, -1.6], [a * 1.24, y, 1.6], 0.03);
      for (let j = -4; j <= 4; j++) {
        tube(
          c,
          [a * 1.24, 0.66, j * 0.36],
          [a * 1.24, 0.89, j * 0.36 + 0.18],
          0.023,
        );
        if (j % 2 === 0)
          tube(c, [a * 1.24, 0.76, j * 0.36], [0, 0.76, j * 0.36], 0.035);
      }
      const rails: Point[] = [
        [x, 0.7, 1.55],
        [x, 1.29, 1.99],
        [x, 1.92, 1.42],
        [x, 1.92, 0.1],
        [x, 1.15, -2.22],
        [x, 0.74, -1.72],
        [x, 0.7, 1.55],
      ];
      rails.slice(1).forEach((v, i) => {
        tube(c, rails[i], v, 0.043);
        tube(c, v, [0, v[1], v[2]], 0.038);
      });
      tube(c, [x, 1.29, 1.99], [x, 1.15, -2.22], 0.033);
      tube(c, [x, 1.92, 0.1], [x, 0.7, 0.1], 0.039);
      box(black, a * 0.35, 1, -1, 0.55, 0.46, 1.19, 0, 0.08);
      box(silver, a * 0.35, 1.29, -1.13, 0.39, 0.18, 0.55, 0, 0.05);
      box(tire, a * 0.35, 1.29, -1.41, 0.31, 0.11, 0.02);
      for (let j = 0; j < 4; j++)
        tube(
          0x696466,
          [a * 0.48, 1, -1.24 + j * 0.18],
          [a * 0.67, 1.28, -1 + j * 0.18],
          0.047,
        );
    }
    led(2, 1.41, 0.84);
  } else if (bug) {
    box(black, 0, 0.52, 0, 1.32, 0.18, 2.86, 0, 0.08);
    box(c, 0, 0.79, -1.27, 0.79, 0.42, 1.39, -0.2, 0.11);
    box(black, 0, 0.77, -1.96, 0.53, 0.29, 0.06, -0.2, 0.05);
    for (let i = -3; i <= 3; i++)
      box(0x51575b, i * 0.059, 0.76, -2, 0.022, 0.22, 0.02, -0.2);
    box(silver, 0, 0.82, 1.26, 1, 0.62, 0.75, 0, 0.09);
    for (let j = 0; j < 6; j++)
      box(black, 0, 0.64 + j * 0.069, 1.65, 0.86, 0.043, 0.07);
    windowPane(1.44, -0.67, 1.3, 0.94, 0.73);
    led(1.87, -0.36, 1.19);
    for (const a of [-1, 1]) {
      const x = a * 0.68;
      seat(a * 0.33, 0.65, 0.02);
      const rail: Point[] = [
        [a * 0.36, 0.85, -1.89],
        [x, 1.09, -0.98],
        [x, 1.79, -0.36],
        [x, 1.81, 0.61],
        [x, 0.69, 1.74],
        [x, 0.55, -0.89],
        [a * 0.36, 0.85, -1.89],
      ];
      rail.slice(1).forEach((v, i) => {
        tube(c, rail[i], v, 0.052);
        tube(black, v, [0, v[1], v[2]], 0.04);
      });
      tube(c, [x, 1.81, 0.61], [x, 0.55, 0.38], 0.043);
      tube(c, [x, 1.3, 1.12], [x, 0.61, -0.74], 0.043);
      tube(black, [x, 1.81, 0.61], [-x, 0.6, 0.68], 0.032);
      box(c, x, 0.69, 0.01, 0.09, 0.27, 1.53, -0.09, 0.04);
      cyl(black, a * 0.48, 0.86, -1.76, 0.143, 0.24, true);
      cyl(cream, a * 0.48, 0.86, -1.89, 0.103, 0.026, true);
      cyl(silver, a * 0.39, 0.59, 1.73, 0.091, 0.42, true);
      cyl(tire, a * 0.39, 0.59, 1.95, 0.067, 0.03, true);
    }
    if (p.spare) {
      const spare = wheel(0, 1.42, 1.3);
      spare.rotation.z = Math.PI / 2;
      root.add(spare);
    }
  } else if (!small) {
    const jeep = k === 0,
      front = -L - 0.61,
      rear = L + 0.61,
      base = h + 0.04,
      top = base + 0.71,
      roof = top + (jeep ? 1.012 : 0.78);
    const start = pick ? -0.92 : big ? -0.75 : -0.64,
      end = pick ? 0.99 : big ? 0.36 : 1.57;
    box(black, 0, base, 0, 1.39, 0.24, 2 * L + 0.85);
    box(c, 0, base + 0.36, 0, 1.65, 0.72, rear * 2, 0, 0.084);
    box(c, 0, top, (front + start) / 2, 1.73, 0.14, start - front, 0, 0.058);
    box(black, 0, base + 0.09, front - 0.09, 2.04, 0.22, 0.22, 0, 0.049);
    box(black, 0, base + 0.04, rear + 0.08, 2, 0.17, 0.22, 0, 0.05);
    box(tire, 0, base + 0.424, front - 0.02, 1.12, 0.405, 0.076, 0, 0.035);
    if (jeep) {
      for (let j = -3; j <= 3; j++)
        box(
          c,
          j * 0.153,
          base + 0.43,
          front - 0.073,
          0.069,
          0.4,
          0.05,
          0,
          0.02,
        );
      box(silver, 0, base + 0.145, front - 0.218, 0.49, 0.115, 0.099);
      windowPane(top + 0.506, start + 0.14, 1.66, 1.05, 0.27);
      tube(
        black,
        [-0.86, roof, start + 0.28],
        [0.86, roof, start + 0.28],
        0.052,
      );
      tube(black, [-0.86, roof, 0.55], [0.86, roof, 0.55], 0.054);
      tube(black, [-0.86, roof, 1.46], [0.86, roof, 1.46], 0.054);
      tube(black, [-0.93, top, -0.92], [-0.93, roof + 0.04, -0.46], 0.068);
      box(black, -0.93, roof + 0.05, -0.51, 0.17, 0.118, 0.25, 0.32, 0.032);
      box(black, 0, top, -0.49, 1.58, 0.24, 0.31, 0, 0.048);
      box(tire, 0, top, 0.82, 1.62, 0.04, 1.81);
    } else {
      box(
        glass,
        0,
        top + 0.36,
        (start + end) / 2 + 0.12,
        1.78,
        0.76,
        end - start - 0.24,
        0,
        0.083,
      );
      box(glass, 0, top + 0.37, start + 0.13, 1.68, 0.76, 0.08, 0.32);
      box(
        c,
        0,
        roof,
        (start + end) / 2 + 0.115,
        1.87,
        0.132,
        end - start - 0.15,
        0,
        0.064,
      );
      box(
        c,
        0,
        top + 0.078,
        (front + start) / 2,
        0.89,
        0.105,
        start - front - 0.23,
        0,
        0.05,
      );
      for (let j = -1; j <= 1; j++)
        box(
          silver,
          0,
          base + 0.42 + j * 0.107,
          front - 0.067,
          1.1,
          0.029,
          0.037,
        );
      for (let j = -2; j <= 2; j++)
        box(black, j * 0.2, base + 0.425, front - 0.08, 0.024, 0.4, 0.023);
      const length = rear - end;
      box(tire, 0, top, (rear + end) / 2, 1.74, 0.042, length);
      for (let j = -4; j <= 4; j++)
        box(
          0x394149,
          j * 0.165,
          top + 0.024,
          (rear + end) / 2,
          0.047,
          0.027,
          length,
        );
      box(c, 0, top + 0.103, rear - 0.06, 1.86, 0.25, 0.128);
      box(black, 0, top + 0.13, rear + 0.01, 0.32, 0.064, 0.024);
      tube(silver, [-0.78, roof, end + 0.13], [0.78, roof, end + 0.13], 0.045);
      if (pick) led(roof + 0.02, start + 0.17, 1.78);
      else
        for (let i of [-0.54, -0.18, 0.18, 0.54]) {
          cyl(black, i, roof + 0.113, end + 0.12, 0.135, 0.148, true);
          cyl(cream, i, roof + 0.113, end + 0.033, 0.099, 0.027, true);
        }
      if (p.rack) {
        box(
          black,
          0,
          roof + 0.102,
          (start + end) / 2 + 0.13,
          1.61,
          0.085,
          0.82,
        );
        box(
          0x856648,
          0,
          roof + 0.23,
          (start + end) / 2 + 0.13,
          1.22,
          0.2,
          0.71,
          0,
          0.068,
        );
        for (let a of [-1, 1])
          box(
            black,
            a * 0.43,
            roof + 0.23,
            (start + end) / 2 + 0.13,
            0.068,
            0.22,
            0.73,
          );
      }
    }
    for (const a of [-1, 1]) {
      const x = a * 0.86;
      box(c, x, base + 0.42, 0, 0.16, 0.62, 2 * rear - 0.12, 0, 0.052);
      tube(c, [x, top, start], [x, roof, start + (jeep ? 0.28 : 0.24)], 0.066);
      box(
        black,
        a * 1.037,
        top + 0.23,
        start + 0.18,
        0.26,
        0.196,
        0.133,
        0,
        0.04,
      );
      tube(
        black,
        [x, top + 0.12, start + 0.18],
        [a * 1.045, top + 0.2, start + 0.18],
        0.032,
      );
      if (jeep) {
        seat(a * 0.39, top + 0.025, 0.038);
        seat(a * 0.39, top + 0.038, 1.017);
        tube(black, [x, top, 0.55], [x, roof, 0.55], 0.059);
        tube(black, [x, roof, start + 0.28], [x, roof, 1.46], 0.054);
        tube(black, [x, roof, 1.46], [x, top, 1.69], 0.056);
        if (p.rack)
          tube(
            black,
            [a * 0.21, roof, start + 0.28],
            [a * 0.21, roof, 0.55],
            0.035,
          );
        for (let y of [0.22, 0.55])
          box(black, a * 0.954, base + y, start + 0.05, 0.04, 0.069, 0.134);
      } else {
        box(c, x, top + 0.38, end - 0.065, 0.149, 0.8, 0.147);
        box(c, x, top + 0.105, (end + rear) / 2, 0.161, 0.25, rear - end);
        box(black, x, top + 0.23, (end + rear) / 2, 0.173, 0.037, rear - end);
        tube(
          silver,
          [a * 0.78, top + 0.23, end + 0.13],
          [a * 0.78, roof, end + 0.13],
          0.046,
        );
        tube(
          silver,
          [a * 0.78, roof, end + 0.13],
          [a * 0.78, top + 0.23, rear - 0.23],
          0.046,
        );
        if (pick) {
          box(c, x, top + 0.39, 0.05, 0.153, 0.76, 0.101);
          box(black, a * 0.95, base + 0.544, 0, 0.038, 0.049, 2 * rear - 0.14);
          box(black, a * 0.958, base + 0.62, -0.09, 0.038, 0.045, 0.182);
        }
      }
      for (let z of [start, pick ? 0.05 : end, pick ? end : 0.55])
        if (z < 1.1) box(black, a * 0.943, base + 0.397, z, 0.012, 0.61, 0.013);
      box(
        black,
        a * 0.96,
        base + 0.606,
        jeep ? 0.39 : end - 0.19,
        0.048,
        0.055,
        0.202,
      );
      if (!big)
        tube(
          silver,
          [a * 1.017, base - 0.021, start],
          [a * 1.017, base - 0.021, 0.64],
          0.055,
        );
      if (big) {
        box(black, a * 0.719, base + 0.45, front - 0.036, 0.32, 0.342, 0.096);
        box(cream, a * 0.719, base + 0.492, front - 0.089, 0.268, 0.177, 0.033);
      } else {
        cyl(black, a * 0.715, base + 0.446, front - 0.052, 0.167, 0.114, true);
        cyl(cream, a * 0.715, base + 0.446, front - 0.12, 0.129, 0.028, true);
      }
      box(gold, a * 0.72, base + 0.282, front - 0.104, 0.216, 0.055, 0.034);
      box(
        0x990e18,
        a * 0.8,
        base + 0.375,
        rear + 0.023,
        0.246,
        0.29,
        0.088,
        0,
        0.032,
      );
      for (const z of axles) {
        const arch = big ? 0.81 : 0.54,
          y = big ? base + 0.34 : 1.13;
        box(black, a * 0.989, y, z, 0.43, 0.116, arch * 1.51, 0, 0.04);
        for (const sign of [-1, 1]) {
          if (pick && ((z === 0.84 && sign === 1) || (z === L && sign === -1)))
            continue;
          box(
            black,
            a * 0.989,
            y - 0.147,
            z + sign * arch * 0.94,
            0.42,
            0.115,
            0.437,
            sign * 0.81,
            0.037,
          );
        }
        if (big) {
          tube(black, [0, r, z], [a * W, r, z], 0.084);
          tube(silver, [a * 0.61, base, 0], [a * 0.86, r, z], 0.044);
          tube(black, [a * 0.68, base, z], [a * 0.57, r, 0], 0.048);
          for (let j = 0; j < 8; j++)
            part(
              new T.TorusGeometry(0.093, 0.018, 5, 12),
              gold,
              a * 0.77,
              r + j * 0.069,
              z,
            ).rotation.x = Math.PI / 2;
        }
      }
    }
    if (pick)
      for (const a of [-1, 1])
        box(black, a * 0.989, 1.13, 1.4, 0.43, 0.116, 0.44);
    if (p.spare && !pick) {
      let spare = wheel(
        0,
        jeep ? top + 0.095 : top + 0.32,
        jeep ? rear + 0.19 : 1.15,
      );
      if (jeep) spare.rotation.y = Math.PI / 2;
      else {
        spare.rotation.z = Math.PI / 2;
        spare.scale.setScalar(0.65);
      }
      root.add(spare);
    }
  } else {
    buildRide(body, rider, c, k === 1 ? "mx" : k === 2 ? "atv" : "adv");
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
  }
  const paint = batch(body);
  // Cockpit coordinates are relative to the left seat cushion.
  function seatedDriver(x: number, y: number, z: number) {
    const driver = new T.Group();
    driver.name = "Driver";
    driver.position.set(x, y, z);
    target = driver;
    const suit = 0x303c50,
      harness = 0xe56d23;
    box(suit, 0, 0.35, 0, 0.363, 0.446, 0.254, 0.08, 0.075);
    box(black, 0, 0.176, -0.06, 0.36, 0.169, 0.31, 0, 0.05);
    box(black, 0, 0.562, 0.015, 0.206, 0.131, 0.178, 0, 0.042);
    const wheelZ = -0.37;
    part(
      new T.TorusGeometry(0.149, 0.017, 7, 22),
      tire,
      0,
      0.419,
      wheelZ,
    ).rotation.x = 0.35;
    tube(black, [0, 0.419, wheelZ], [0, 0.238, -0.61], 0.04);
    tube(black, [0, 0.419, wheelZ], [0, 0.28, wheelZ - 0.05], 0.014);
    cyl(silver, 0, 0.419, wheelZ, 0.042, 0.044, true);
    for (const side of [-1, 1]) {
      const hand: Point = [side * 0.145, 0.45, wheelZ + 0.01];
      const elbow: Point = [side * 0.223, 0.314, -0.173];
      const knee: Point = [side * 0.109, 0.19, -0.365];
      tube(black, [0, 0.419, wheelZ], hand, 0.013);
      tube(suit, [side * 0.098, 0.176, -0.036], knee, 0.083);
      tube(black, knee, [side * 0.112, -0.065, -0.531], 0.068);
      box(
        black,
        side * 0.112,
        -0.083,
        -0.557,
        0.137,
        0.121,
        0.219,
        -0.27,
        0.035,
      );
      tube(suit, [side * 0.155, 0.49, 0], elbow, 0.071);
      tube(suit, elbow, hand, 0.057);
      box(black, ...hand, 0.088, 0.104, 0.103, 0, 0.028);
      box(harness, side * 0.105, 0.369, -0.129, 0.045, 0.37, 0.023, 0.08);
      box(silver, side * 0.105, 0.332, -0.143, 0.057, 0.058, 0.017);
      part(new T.SphereGeometry(0.075, 10, 7), suit, side * 0.158, 0.485, 0);
    }
    batch(driver);
    const helmet = new T.Group();
    helmet.name = "Helmet";
    buildHelmet(helmet);
    batch(helmet);
    helmet.scale.setScalar(0.79);
    helmet.position.set(0, 0.716, -0.028);
    driver.add(helmet);
    body.add(driver);
    target = body;
  }
  if (k === 0) seatedDriver(-0.39, h + 0.775, 0.038);
  if (bug) seatedDriver(-0.33, 0.65, 0.02);
  if (tracked) seatedDriver(-0.34, 0.86, 0.63);

  if (k === 5) body.add(windscreen());
  const decal = graphics(p.livery, k);
  const panel = new T.Vector4(
    k === 5 ? 1.038 : bike ? 0.94 : small ? 0.73 : bug ? 0.73 : h + 0.38,
    bike ? 0.35 : small ? 0.38 : bug ? 0.43 : 0.62,
    bike ? 0.8 : small ? 1.37 : bug ? 1.74 : 2.55,
    k === 5 ? -0.425 : bike ? -0.26 : k === 2 ? -0.77 : 0,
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
      i * (bug ? 0.38 : tracked ? 0.6 : 0.8),
      k === 1
        ? 1.052
        : k === 5
          ? 0.955
          : small
            ? 0.733
            : tracked
              ? 1.29
              : bug
                ? 0.981
                : h + 0.42,
      k === 1
        ? 1.015
        : k === 5
          ? 1.01
          : small
            ? 1.11
            : tracked
              ? 2
              : bug
                ? 1.679
                : L + 0.69,
    );
    body.add(l);
  }
  return { tracks, decal, mud, root, body, rider, wheels, r, L, W, brake };
}

// Fit the parked chassis to the contact patches independently of the live drive.
export function parkOnTerrain(
  model: ReturnType<typeof car>,
  p: Pick<Save, "x" | "z" | "yaw">,
  land: { ground(x: number, z: number): number },
) {
  const { root, wheels, W, L, r, tracks } = model;
  if (wheels.length === 2) return;
  const a = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const sample = (x: number, z: number) =>
    land.ground(p.x + x * c - z * a, p.z + z * c + x * a);
  const fl = sample(-W, -L),
    fr = sample(W, -L);
  const rl = sample(-W, L),
    rr = sample(W, L);
  const pitch = Math.atan((fl + fr - rl - rr) / (4 * L));
  const bank = W ? (fr + rr - fl - rl) / (4 * W) : 0;
  root.rotation.set(pitch, -p.yaw, Math.atan(bank * Math.cos(pitch)), "YXZ");
  root.position.y = (fl + fr + rl + rr) / 4;
  if (tracks) return;
  // Let each wheel follow bumps, including the pickup's third axle.
  const foot = new T.Vector3();
  const up = new T.Vector3(0, 1, 0).applyQuaternion(root.quaternion);
  for (const wheel of wheels) {
    wheel.rotation.y = 0;
    foot
      .set(wheel.position.x, 0, wheel.position.z)
      .applyQuaternion(root.quaternion);
    const gap =
      land.ground(p.x + foot.x, p.z + foot.z) - root.position.y - foot.y;
    wheel.position.y = r + gap * up.y;
  }
}
