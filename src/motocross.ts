import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
type P = [number, number, number];
type Color = number | string;
type Section = [axis: number, center: number, width: number, depth: number];
const dark = 0x17202a,
  rubber = 0x101318,
  steel = 0x9daab3,
  white = 0xf3f3e8,
  gold = 0xe59b30,
  alloy = 0x44515e;

// Elliptical sections follow the spine of the tank, seat, helmet and jersey.
function shell(rows: Section[], vertical: boolean) {
  const v: number[] = [],
    faces: number[] = [],
    n = 12;
  for (const [j, [axis, center, w, h]] of rows.entries()) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        x = w * Math.cos(a),
        d = center + h * Math.sin(a);
      v.push(x, vertical ? axis : d, vertical ? d : axis);
      if (j) {
        const b = (j - 1) * n + i,
          k = (j - 1) * n + ((i + 1) % n);
        faces.push(b, b + n, k, k, b + n, k + n);
      }
    }
  }
  const end = (rows.length - 1) * n;
  for (let i = 1; i < n - 1; i++)
    faces.push(0, i, i + 1, end, end + i + 1, end + i);
  if (!vertical) faces.reverse();
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
export function motocross(body: T.Group, rider: T.Group, paint: string) {
  let group = body;
  function add(color: Color, g: T.BufferGeometry, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  function box(
    color: Color,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    round = 0,
  ) {
    const m = add(
      color,
      round
        ? new RoundedBoxGeometry(w, h, d, 1, round)
        : new T.BoxGeometry(w, h, d),
      x,
      y,
      z,
    );
    m.rotation.x = angle;
    return m;
  }
  function rod(color: Color, a: P, b: P, r: number, end = r) {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      mid = u.clone().lerp(v, 0.5);
    const m = add(
      color,
      new T.CylinderGeometry(end, r, u.distanceTo(v), 10),
      mid.x,
      mid.y,
      mid.z,
    );
    m.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      v.sub(u).normalize(),
    );
  }
  function pipe(color: Color, r: number, ...points: P[]) {
    add(
      color,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        16,
        r,
        7,
      ),
    );
  }
  function oval(
    color: Color,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    add(color, new T.SphereGeometry(1, 14, 10), x, y, z).scale.set(w, h, d);
  }
  // Raised fenders, radiator shrouds, saddle and pointed tail.
  add(
    paint,
    shell(
      [
        [-1.23, 0.855, 0.064, 0.014],
        [-1.14, 0.916, 0.125, 0.028],
        [-0.89, 0.98, 0.145, 0.036],
        [-0.66, 0.985, 0.134, 0.044],
        [-0.52, 0.937, 0.108, 0.04],
        [-0.42, 0.78, 0.085, 0.02],
      ],
      false,
    ),
  );
  add(
    paint,
    shell(
      [
        [-0.49, 0.98, 0.14, 0.14],
        [-0.38, 0.919, 0.208, 0.194],
        [-0.2, 0.924, 0.184, 0.153],
        [0.08, 0.92, 0.125, 0.072],
      ],
      false,
    ),
  );
  add(
    paint,
    shell(
      [
        [0.08, 0.89, 0.108, 0.054],
        [0.32, 0.89, 0.172, 0.107],
        [0.54, 0.907, 0.195, 0.14],
        [0.77, 0.997, 0.152, 0.09],
        [0.94, 1.069, 0.112, 0.039],
        [1.13, 1.092, 0.073, 0.012],
      ],
      false,
    ),
  );
  add(
    rubber,
    shell(
      [
        [-0.32, 1.082, 0.091, 0.022],
        [-0.19, 1.023, 0.109, 0.045],
        [0.04, 0.98, 0.123, 0.054],
        [0.33, 0.997, 0.147, 0.058],
        [0.62, 1.049, 0.132, 0.048],
        [0.82, 1.082, 0.108, 0.022],
      ],
      false,
    ),
  );
  box(white, 0, 1.127, -0.661, 0.306, 0.284, 0.082, 0.256, 0.04);
  box(dark, 0, 1.136, -0.706, 0.254, 0.212, 0.025, 0.256, 0.012);
  // Raised race digits stay readable without the runtime decal texture.
  function numberPlate(y: number, z: number, angle: number, front: boolean) {
    const segment = (x: number, h: number, w: number, d: number) =>
      box(
        white,
        x,
        y + h * Math.cos(angle),
        z + h * Math.sin(angle),
        w,
        d,
        0.008,
        angle,
      );
    for (const side of [-1, 1]) {
      const x = side * (front ? -1 : 1) * 0.052;
      for (const dir of [-1, 1]) {
        segment(x + dir * 0.032, 0, 0.019, 0.127);
        segment(x, dir * 0.062, 0.074, 0.019);
      }
      if (side === 1) segment(x, 0, 0.068, 0.017);
    }
  }
  numberPlate(1.136, -0.723, 0.256, true);
  // Finned cylinder, crankcase, header, muffler and drive chain.
  box(alloy, 0, 0.591, -0.035, 0.272, 0.296, 0.346, 0.14, 0.052);
  for (let i = 0; i < 7; i++)
    box(
      i % 2 ? steel : dark,
      0,
      0.681 + i * 0.022,
      -0.154 - i * 0.006,
      0.275,
      0.016,
      0.187,
      0.2,
    );
  rod(alloy, [-0.167, 0.55, 0.008], [0.167, 0.55, 0.008], 0.128);
  pipe(
    0xa86b39,
    0.033,
    [0.091, 0.73, -0.22],
    [0.14, 0.64, -0.338],
    [0.154, 0.453, -0.25],
    [0.154, 0.44, 0.119],
    [0.143, 0.718, 0.344],
    [0.148, 0.868, 0.62],
  );
  rod(steel, [0.145, 0.797, 0.44], [0.158, 0.933, 0.94], 0.066, 0.079);
  rod(dark, [0.158, 0.933, 0.94], [0.16, 0.95, 1.008], 0.059, 0.042);
  for (let j of [-1, 1])
    rod(
      0xa38b57,
      [-0.113, 0.526 + j * 0.053, 0.09],
      [-0.113, 0.39 + j * 0.106, 0.78],
      0.012,
    );
  for (const s of [-1, 1]) {
    const x = 0.118 * s;
    rod(steel, [x, 0.39, -0.78], [x, 1.224, -0.488], 0.033);
    rod(gold, [x, 0.758, -0.651], [x, 1.205, -0.494], 0.045);
    rod(white, [x, 0.402, -0.776], [x, 0.705, -0.67], 0.054, 0.043);
    box(white, s * 0.171, 0.932, 0.515, 0.039, 0.117, 0.342, -0.196, 0.018);
    box(dark, s * 0.192, 0.942, 0.52, 0.011, 0.044, 0.283, -0.196);
    rod(alloy, [x, 0.54, 0.065], [x, 0.39, 0.78], 0.064, 0.037);
    rod(steel, [x, 0.453, -0.23], [x, 1.028, -0.416], 0.031);
    rod(steel, [x, 0.452, -0.23], [x, 0.453, 0.137], 0.027);
    rod(steel, [x, 0.453, 0.137], [x, 0.971, -0.341], 0.044);
    rod(dark, [x, 0.57, 0.08], [x, 0.983, 0.552], 0.026);
    rod(steel, [x, 0.548, 0.008], [s * 0.183, 0.548, 0.008], 0.092);
    rod(alloy, [x, 0.428, 0.04], [s * 0.305, 0.428, 0.04], 0.023);
    box(dark, s * 0.15, 0.807, -0.306, 0.057, 0.22, 0.126, 0.24);
    for (let j = 0; j < 4; j++)
      box(
        steel,
        s * 0.182,
        0.746 + j * 0.033,
        -0.304,
        0.018,
        0.012,
        0.11,
        0.15,
      );
    // Radiator wing and vents.
    box(paint, s * 0.187, 0.928, -0.345, 0.052, 0.207, 0.282, -0.36, 0.021);
    for (let j = 0; j < 3; j++)
      box(
        dark,
        s * 0.216,
        0.855 + j * 0.032,
        -0.37,
        0.009,
        0.012,
        0.111,
        -0.36,
      );
    rod(steel, [0, 1.224, -0.49], [s * 0.29, 1.268, -0.499], 0.021);
    rod(rubber, [s * 0.273, 1.267, -0.5], [s * 0.468, 1.267, -0.5], 0.029);
    rod(steel, [s * 0.26, 1.257, -0.5], [s * 0.42, 1.218, -0.566], 0.009);
    pipe(
      dark,
      0.009,
      [s * 0.29, 1.27, -0.51],
      [s * 0.2, 1.365, -0.618],
      [s * 0.044, 1.3, -0.61],
      [s * 0.064, 0.897, -0.517],
    );
  }
  rod(dark, [-0.146, 1.214, -0.5], [0.146, 1.214, -0.5], 0.052);
  pipe(
    gold,
    0.014,
    ...Array.from({ length: 18 }, (_, i): P => [
      0.046 * Math.cos(i * 2.4),
      0.562 + i * 0.018,
      0.28 - i * 0.006 + 0.046 * Math.sin(i * 2.4),
    ]),
  );
  // Seated rider, hips above the saddle and boots resting on both pegs.
  group = rider;
  oval(dark, 0, 1.094, 0.157, 0.176, 0.127, 0.18);
  add(
    paint,
    shell(
      [
        [1.103, 0.145, 0.162, 0.132],
        [1.19, 0.11, 0.184, 0.133],
        [1.284, 0.069, 0.154, 0.127],
        [1.484, -0.025, 0.233, 0.157],
        [1.556, -0.041, 0.214, 0.13],
        [1.613, -0.062, 0.107, 0.089],
      ],
      true,
    ),
  );
  rod(rubber, [0, 1.546, -0.047], [0, 1.693, -0.111], 0.09);
  numberPlate(1.443, 0.201, -0.42, false);
  box(dark, 0, 1.39, 0.173, 0.302, 0.378, 0.085, -0.42, 0.038);
  for (let j = 0; j < 2; j++)
    box(
      alloy,
      0,
      1.284 + j * 0.068,
      0.268 - j * 0.03,
      0.236 - j * 0.013,
      0.044,
      0.019,
      -0.42,
    );
  for (const s of [-1, 1]) {
    const hip: P = [s * 0.118, 1.092, 0.15],
      knee: P = [s * 0.212, 0.798, -0.139],
      ankle: P = [s * 0.225, 0.521, 0.043];
    rod(dark, hip, knee, 0.118, 0.092);
    oval(alloy, ...knee, 0.102, 0.114, 0.102);
    rod(white, ankle, [s * 0.221, 0.744, -0.108], 0.081, 0.095);
    for (let j = 0; j < 3; j++)
      box(
        j === 2 ? paint : dark,
        s * 0.228,
        0.568 + j * 0.061,
        0.013 - j * 0.043,
        0.17,
        0.026,
        0.181,
        0.53,
      );
    box(white, s * 0.226, 0.504, -0.018, 0.168, 0.128, 0.298, 0, 0.047);
    box(rubber, s * 0.226, 0.45, -0.02, 0.174, 0.041, 0.307, 0, 0.016);
    const shoulder: P = [s * 0.201, 1.494, -0.038],
      elbow: P = [s * 0.365, 1.359, -0.215],
      hand: P = [s * 0.372, 1.27, -0.5];
    oval(dark, ...shoulder, 0.107, 0.107, 0.117);
    rod(dark, shoulder, elbow, 0.097, 0.073);
    oval(paint, ...elbow, 0.082, 0.082, 0.085);
    rod(white, elbow, hand, 0.076, 0.047);
    rod(
      paint,
      [s * 0.37, 1.309, -0.373],
      [s * 0.372, 1.284, -0.455],
      0.064,
      0.058,
    );
    oval(rubber, ...hand, 0.068, 0.058, 0.071);
    box(alloy, s * 0.37, 1.318, -0.508, 0.095, 0.02, 0.062, 0.24, 0.009);
  }
  // Full-face shell, goggle strap, lens, peak and ventilated chin guard.
  add(
    white,
    shell(
      [
        [1.618, -0.127, 0.136, 0.151],
        [1.697, -0.136, 0.18, 0.202],
        [1.826, -0.133, 0.186, 0.219],
        [1.914, -0.127, 0.151, 0.183],
        [1.959, -0.12, 0.091, 0.114],
        [1.972, -0.12, 0.036, 0.046],
      ],
      true,
    ),
  );
  add(
    dark,
    shell(
      [
        [1.755, -0.135, 0.192, 0.224],
        [1.825, -0.135, 0.195, 0.228],
      ],
      true,
    ),
  );
  oval(dark, 0, 1.796, -0.302, 0.172, 0.081, 0.108);
  oval(0x157385, 0, 1.797, -0.322, 0.154, 0.062, 0.096);
  oval(0x8ce4e3, 0, 1.823, -0.397, 0.089, 0.009, 0.019);
  box(white, 0, 1.684, -0.311, 0.253, 0.131, 0.203, 0.19, 0.054);
  box(dark, 0, 1.678, -0.408, 0.127, 0.064, 0.024, 0.19, 0.011);
  for (let i = -1; i <= 1; i++)
    box(alloy, i * 0.034, 1.677, -0.421, 0.012, 0.045, 0.006, 0.19);
  add(
    paint,
    shell(
      [
        [-0.493, 1.888, 0.103, 0.009],
        [-0.431, 1.91, 0.178, 0.019],
        [-0.283, 1.906, 0.193, 0.028],
        [-0.151, 1.875, 0.169, 0.024],
      ],
      false,
    ),
  );
  for (const s of [-1, 1])
    oval(paint, s * 0.17, 1.795, -0.127, 0.029, 0.039, 0.057);
}
