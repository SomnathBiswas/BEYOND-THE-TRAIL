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

// Elliptical sections follow the spine of the tank, seat and jersey.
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
export function buildRide(
  body: T.Group,
  rider: T.Group,
  paint: string,
  kind: "mx" | "atv" | "adv",
) {
  const atv = kind === "atv",
    adv = kind === "adv";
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
  function quad() {
    // Curved wheel arches wrap the tires without closing the foot wells.
    const arch: Section[] = [
      [0.296, 0.369, 0.19, 0.031],
      [0.328, 0.563, 0.224, 0.065],
      [0.423, 0.746, 0.255, 0.082],
      [0.596, 0.851, 0.272, 0.085],
      [0.86, 0.864, 0.266, 0.073],
      [1.046, 0.802, 0.25, 0.072],
      [1.17, 0.642, 0.218, 0.041],
    ];
    for (const end of [-1, 1]) {
      const z = end * 0.79;
      box(paint, 0, 0.71, z, 0.88, 0.363, 0.647, 0, 0.115);
      box(dark, 0, 0.518, z, 0.664, 0.244, 0.71, 0, 0.065);
      const profile = arch.map(([a, y, w, h]): Section => [a * end, y, w, h]);
      if (end < 0) profile.reverse();
      for (const side of [-1, 1]) {
        add(paint, shell(profile, false), side * 0.535);
        pipe(
          rubber,
          0.021,
          ...profile.map(([z, y, w]): P => [(0.535 + w) * side, y - 0.012, z]),
        );
        for (const a of [0.63, 0.95])
          rod(
            dark,
            [side * 0.46, 0.877, end * a],
            [side * 0.46, 1.001, end * a],
            0.022,
          );
      }
      // Rounded perimeter and slatted cargo deck.
      const d = end > 0 ? 0.284 : 0.234;
      const rail = new T.Shape();
      rail.moveTo(-0.57, -d);
      rail.lineTo(0.57, -d);
      rail.quadraticCurveTo(0.68, -d, 0.68, 0.11 - d);
      rail.lineTo(0.68, d - 0.11);
      rail.quadraticCurveTo(0.68, d, 0.57, d);
      rail.lineTo(-0.57, d);
      rail.quadraticCurveTo(-0.68, d, -0.68, d - 0.11);
      rail.lineTo(-0.68, 0.11 - d);
      rail.quadraticCurveTo(-0.68, -d, -0.57, -d);
      const path = rail
        .getPoints(5)
        .slice(0, -1)
        .map((v) => new T.Vector3(v.x, 1.004, v.y + z));
      add(
        dark,
        new T.TubeGeometry(
          new T.CatmullRomCurve3(path, true),
          56,
          0.024,
          7,
          true,
        ),
      );
      for (let i = -2; i <= 2; i++)
        rod(dark, [i * 0.235, 1, z - d], [i * 0.235, 1, z + d], 0.016);
      rod(alloy, [-0.68, 0.996, z], [0.68, 0.996, z], 0.015);
    }
    add(
      paint,
      shell(
        [
          [-0.61, 0.85, 0.27, 0.134],
          [-0.39, 0.919, 0.242, 0.18],
          [-0.24, 0.846, 0.19, 0.144],
          [0.22, 0.822, 0.183, 0.12],
          [0.6, 0.829, 0.22, 0.124],
        ],
        false,
      ),
    );
    add(
      rubber,
      shell(
        [
          [-0.304, 0.989, 0.116, 0.044],
          [-0.17, 0.951, 0.151, 0.068],
          [0.132, 0.934, 0.192, 0.088],
          [0.453, 0.96, 0.216, 0.093],
          [0.522, 0.947, 0.2, 0.064],
        ],
        false,
      ),
    );
    box(alloy, 0, 0.57, 0, 0.405, 0.397, 0.733, 0, 0.074);
    rod(steel, [-0.221, 0.604, 0.03], [0.221, 0.604, 0.03], 0.122);
    box(dark, 0, 0.667, -1.111, 0.515, 0.323, 0.082, 0, 0.038);
    for (let j = 0; j < 5; j++)
      box(alloy, 0, 0.56 + 0.049 * j, -1.157, 0.446, 0.019, 0.025);
    pipe(
      dark,
      0.032,
      [-0.48, 0.407, -1.03],
      [-0.36, 0.476, -1.195],
      [0, 0.45, -1.216],
      [0.36, 0.476, -1.195],
      [0.48, 0.407, -1.03],
    );
    for (const s of [-1, 1]) {
      box(dark, s * 0.41, 0.718, -1.096, 0.298, 0.173, 0.083, 0, 0.035);
      box(0xfff4c5, s * 0.41, 0.728, -1.142, 0.242, 0.106, 0.031, 0, 0.015);
      box(0xe64a23, s * 0.409, 0.722, 1.109, 0.205, 0.083, 0.036);
      box(rubber, s * 0.424, 0.377, 0, 0.405, 0.065, 0.721, 0, 0.023);
      for (let j = -3; j <= 3; j++)
        box(alloy, s * 0.435, 0.417, j * 0.088, 0.355, 0.016, 0.03);
      rod(dark, [s * 0.594, 0.387, -0.334], [s * 0.594, 0.387, 0.334], 0.023);
      rod(dark, [s * 0.26, 0.451, -1.188], [s * 0.256, 0.79, -1.164], 0.022);
      rod(steel, [s * 0.251, 0.424, -0.338], [s * 0.251, 0.424, 0.338], 0.026);
    }
    rod(alloy, [0, 0.917, -0.388], [0, 1.23, -0.49], 0.057);
    box(dark, 0, 1.197, -0.47, 0.253, 0.132, 0.175, 0.33, 0.045);
    box(0x81b8bd, 0, 1.231, -0.39, 0.157, 0.064, 0.021, 0.33);
  }
  function touring() {
    // Low mudguard, broad tank and stepped two-piece touring saddle.
    add(
      paint,
      shell(
        [
          [-1.125, 0.675, 0.068, 0.019],
          [-0.991, 0.789, 0.108, 0.035],
          [-0.782, 0.838, 0.119, 0.039],
          [-0.57, 0.787, 0.109, 0.03],
          [-0.462, 0.623, 0.09, 0.018],
        ],
        false,
      ),
    );
    add(
      paint,
      shell(
        [
          [-0.82, 1.112, 0.134, 0.101],
          [-0.611, 1.116, 0.204, 0.145],
          [-0.412, 1.008, 0.277, 0.208],
          [-0.254, 0.97, 0.247, 0.195],
          [0.012, 0.906, 0.145, 0.118],
        ],
        false,
      ),
    );
    add(
      rubber,
      shell(
        [
          [-0.22, 1.039, 0.112, 0.039],
          [0.061, 0.956, 0.146, 0.07],
          [0.316, 0.982, 0.166, 0.066],
          [0.433, 1.055, 0.185, 0.071],
          [0.748, 1.056, 0.169, 0.062],
          [0.814, 1.044, 0.136, 0.023],
        ],
        false,
      ),
    );
    box(dark, 0, 0.921, 0.585, 0.311, 0.153, 0.852, -0.084, 0.038);
    box(steel, 0, 0.408, -0.086, 0.42, 0.161, 0.597, 0.124, 0.044);
    box(alloy, 0, 0.676, -0.369, 0.373, 0.405, 0.093, 0.214, 0.034);
    for (let i = -4; i <= 4; i++)
      box(rubber, i * 0.037, 0.685, -0.425, 0.014, 0.316, 0.027, 0.214);
    box(dark, 0, 1.164, -0.794, 0.389, 0.208, 0.153, 0.3, 0.062);
    box(0xe6faff, 0, 1.182, -0.873, 0.296, 0.083, 0.045, 0.3, 0.019);
    box(steel, 0, 1.085, 0.886, 0.441, 0.047, 0.307, 0, 0.02);
    for (let i = -2; i <= 2; i++)
      box(dark, i * 0.078, 1.11, 0.89, 0.035, 0.01, 0.223);
    for (const s of [-1, 1]) {
      const x = 0.302 * s;
      pipe(
        alloy,
        0.024,
        [s * 0.17, 0.49, -0.198],
        [x, 0.528, -0.438],
        [x, 0.872, -0.518],
        [x, 0.991, -0.36],
        [s * 0.19, 0.855, -0.074],
      );
      box(paint, s * 0.244, 0.978, -0.418, 0.069, 0.278, 0.311, 0.39, 0.033);
      for (let j = 0; j < 3; j++)
        box(
          dark,
          s * 0.281,
          0.879 + j * 0.043,
          -0.463,
          0.014,
          0.021,
          0.137,
          0.38,
        );
      for (let j = 0; j < 4; j++)
        box(
          dark,
          s * 0.209,
          0.422,
          -0.26 + 0.067 * j,
          0.018,
          0.068,
          0.028,
          0.38,
        );
      rod(dark, [s * 0.185, 1.01, -0.706], [s * 0.185, 1.01, -0.795], 0.056);
      rod(white, [s * 0.185, 1.01, -0.795], [s * 0.185, 1.01, -0.805], 0.044);
      rod(alloy, [s * 0.28, 1.274, -0.519], [s * 0.458, 1.492, -0.566], 0.012);
      oval(dark, s * 0.473, 1.509, -0.565, 0.089, 0.053, 0.024);
      oval(steel, s * 0.473, 1.51, -0.546, 0.076, 0.041, 0.01);
      box(paint, s * 0.395, 1.26, -0.587, 0.213, 0.091, 0.048, 0.17, 0.023);
      rod(dark, [s * 0.464, 1.267, -0.503], [s * 0.484, 1.267, -0.589], 0.014);
      // Aluminium panniers with reinforced corners, lid seals, latches and reflectors.
      const px = s * 0.383;
      rod(alloy, [0, 0.958, 0.566], [px, 0.958, 0.566], 0.037);
      box(0xacb7b9, px, 0.857, 0.702, 0.31, 0.453, 0.656, 0, 0.044);
      for (const y of [0.653, 1.027])
        box(dark, px, y, 0.702, 0.325, 0.049, 0.674, 0, 0.021);
      box(steel, px, 1.074, 0.702, 0.329, 0.064, 0.672, 0, 0.028);
      for (const z of [0.418, 0.985]) {
        box(alloy, s * 0.535, 0.846, z, 0.035, 0.407, 0.054);
        box(dark, s * 0.556, 1.036, z, 0.028, 0.088, 0.075);
        box(steel, s * 0.571, 1.036, z, 0.012, 0.044, 0.048);
      }
      box(0xce3525, px, 0.947, 1.035, 0.223, 0.045, 0.015);
      box(dark, px, 1.118, 0.702, 0.048, 0.024, 0.274);
    }
  }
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
  if (atv) quad();
  else {
    if (adv) touring();
    else {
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
      numberPlate(1.136, -0.723, 0.256, true);
    }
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
      if (!adv) {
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
      }
    }
    pipe(
      gold,
      0.014,
      ...Array.from({ length: 18 }, (_, i): P => [
        0.046 * Math.cos(i * 2.4),
        0.562 + i * 0.018,
        0.28 - i * 0.006 + 0.046 * Math.sin(i * 2.4),
      ]),
    );
  }
  for (const s of [-1, 1]) {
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
  if (kind === "mx") numberPlate(1.443, 0.201, -0.42, false);
  else
    for (let i = 0; i < 3; i++)
      box(
        i === 1 ? paint : white,
        0,
        1.38 + 0.052 * i,
        0.232 - 0.023 * i,
        0.224 - 0.025 * i,
        0.027,
        0.018,
        -0.42,
      );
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
    const spread = atv ? 0.154 : adv ? 0.037 : 0;
    const hip: P = [s * 0.118, 1.092, 0.15],
      knee: P = [s * (0.212 + spread), 0.798, -0.139],
      ankle: P = [s * (0.225 + spread), 0.521, 0.043];
    rod(dark, hip, knee, 0.118, 0.092);
    oval(alloy, ...knee, 0.102, 0.114, 0.102);
    rod(white, ankle, [s * (0.221 + spread), 0.744, -0.108], 0.081, 0.095);
    for (let j = 0; j < 3; j++)
      box(
        j === 2 ? paint : dark,
        s * (0.228 + spread),
        0.568 + j * 0.061,
        0.013 - j * 0.043,
        0.17,
        0.026,
        0.181,
        0.53,
      );
    box(
      white,
      s * (0.226 + spread),
      0.504,
      -0.018,
      0.168,
      0.128,
      0.298,
      0,
      0.047,
    );
    box(
      rubber,
      s * (0.226 + spread),
      0.45,
      -0.02,
      0.174,
      0.041,
      0.307,
      0,
      0.016,
    );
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
}

export function windscreen() {
  const positions: number[] = [],
    faces: number[] = [];
  const rows = [
    [1.223, -0.858, 0.19],
    [1.34, -0.809, 0.201],
    [1.555, -0.719, 0.143],
    [1.606, -0.698, 0.109],
  ];
  rows.forEach(([y, z, w], j) => {
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1,
        k = j * 13 + i;
      positions.push(t * w, y - 0.012 * t * t, z + 0.061 * t * t);
      if (j && i) faces.push(k - 14, k - 1, k, k - 14, k, k - 13);
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const screen = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      color: 0x6695aa,
      transparent: true,
      opacity: 0.58,
      roughness: 0.17,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  screen.name = "Windscreen";
  return screen;
}
