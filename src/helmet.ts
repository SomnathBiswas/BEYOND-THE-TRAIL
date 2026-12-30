import * as T from "three";

type Point = [number, number, number];
const pearl = 0xe4e7e9,
  trim = 0x202730,
  gasket = 0x10171e,
  silver = 0x959da5;
export function buildHelmet(group: T.Group) {
  function part(g: T.BufferGeometry, color: number, ...center: Point) {
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color }));
    m.position.set(...center);
    group.add(m);
    return m;
  }
  // Sweep a surface across each profile. Two-sided peaks have a separate underside.
  function surface(
    color: number,
    rows: number,
    columns: number,
    point: (j: number, u: number) => Point,
    reverse = false,
  ) {
    const vertices: number[] = [],
      indices: number[] = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i <= columns; i++) {
        vertices.push(...point(j, i / columns));
        const k = j * (columns + 1) + i;
        if (i < columns && j < rows - 1)
          indices.push(
            k,
            k + columns + 1,
            k + 1,
            k + 1,
            k + columns + 1,
            k + columns + 2,
          );
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(reverse ? indices.reverse() : indices);
    g.computeVertexNormals();
    part(g, color, 0, 0, 0);
  }
  // Height, half-width, rear depth, forward reach, upsweep at the nape.
  type Ring = [number, number, number, number, number];
  function loft(color: number, profile: Ring[]) {
    surface(color, profile.length, 40, (j, u) => {
      const [y, w, back, front, rise] = profile[j],
        a = u * 2 * Math.PI,
        c = Math.cos(a);
      return [
        w * Math.sin(a),
        y + (rise * (1 - c)) / 2,
        -c * (c > 0 ? front : back),
      ];
    });
  }
  const base: Ring = [-0.174, 0.154, 0.154, 0.242, 0.045];
  const lip: Ring = [-0.093, 0.183, 0.204, 0.292, 0.01];
  const brow: Ring = [0.084, 0.182, 0.208, 0.218, 0];
  loft(trim, [
    [-0.177, 0.088, 0.102, 0.124, 0.041],
    [-0.182, 0.142, 0.145, 0.227, 0.047],
    base,
  ]);
  loft(pearl, [
    base,
    [-0.159, 0.169, 0.174, 0.283, 0.048],
    [-0.128, 0.18, 0.192, 0.312, 0.031],
    lip,
    [-0.088, 0.177, 0.198, 0.273, 0.009],
  ]);
  loft(pearl, [
    [-0.096, 0.182, 0.203, 0.16, 0.01],
    [-0.02, 0.191, 0.224, 0.165, 0],
    [0.054, 0.19, 0.22, 0.181, 0],
    brow,
    [0.127, 0.16, 0.186, 0.186, 0],
    [0.16, 0.126, 0.145, 0.149, 0],
    [0.185, 0.079, 0.09, 0.099, 0],
    [0.195, 0.036, 0.041, 0.052, 0],
    [0.198, 0, 0, 0, 0],
  ]);
  // Wrapped face opening, recessed under the shield.
  function arc(color: number, profile: number[][], angle: number) {
    surface(color, profile.length, 28, (j, u) => {
      const [y, w, d, lift] = profile[j],
        a = (u * 2 - 1) * angle;
      return [w * Math.sin(a), y + lift * Math.sin(a) ** 2, -d * Math.cos(a)];
    });
  }
  arc(
    gasket,
    [
      [-0.102, 0.184, 0.275, 0.028],
      [-0.047, 0.19, 0.225, 0.011],
      [0.082, 0.19, 0.233, -0.01],
    ],
    1.21,
  );
  arc(
    silver,
    [
      [-0.102, 0.184, 0.298, 0.01],
      [-0.089, 0.186, 0.295, 0.012],
      [-0.083, 0.18, 0.281, 0.011],
    ],
    1.23,
  );
  arc(
    trim,
    [
      [-0.032, 0.195, 0.238, -0.012],
      [0.065, 0.195, 0.243, 0.008],
      [0.087, 0.181, 0.225, 0.006],
    ],
    1.32,
  );
  arc(
    0x506574,
    [
      [-0.026, 0.196, 0.241, -0.011],
      [0.031, 0.198, 0.25, -0.008],
      [0.075, 0.188, 0.235, 0.004],
    ],
    1.29,
  );
  arc(
    0x8ba1ac,
    [
      [0.037, 0.198, 0.25, -0.008],
      [0.066, 0.192, 0.24, 0.001],
    ],
    1.24,
  );
  // Curved overhanging peak, narrow crown bridge and folded side mounts.
  const peak = [
    [-0.366, 0.119, 0.091, 0.015],
    [-0.324, 0.171, 0.123, 0.031],
    [-0.249, 0.203, 0.157, 0.066],
    [-0.168, 0.204, 0.18, 0.12],
    [-0.094, 0.195, 0.196, 0.152],
  ];
  function peakPoint(j: number, u: number): Point {
    const [z, w, y, bend] = peak[j],
      t = u * 2 - 1;
    return [w * t, y - bend * t * t, z + 0.023 * t * t];
  }
  surface(pearl, peak.length, 24, peakPoint);
  surface(silver, peak.length, 24, peakPoint, true);
  for (const side of [-1, 1]) {
    surface(
      pearl,
      peak.length,
      1,
      (j, u) => {
        const [x, y, z] = peakPoint(j, (side + 1) / 2);
        return [x, y - u * (0.009 + 0.012 * j), z + u * 0.012];
      },
      side > 0,
    );
    const x = 0.193 * side;
    for (const [offset, radius, color] of [
      [0, 0.051, pearl],
      [0.011, 0.027, gasket],
      [0.018, 0.018, trim],
      [0.024, 0.009, silver],
    ]) {
      part(
        new T.CylinderGeometry(radius, radius, 0.013, 12),
        color,
        x + side * offset,
        0.032,
        -0.088,
      ).rotation.z = Math.PI / 2;
    }
    part(
      new T.BoxGeometry(0.003, 0.004, 0.016),
      gasket,
      side * 0.225,
      0.032,
      -0.088,
    ).rotation.x = 0.54;
    for (let i = 0; i < 3; i++) {
      part(
        new T.BoxGeometry(0.006, 0.012, 0.026),
        trim,
        side * (0.177 - i * 0.005),
        -0.118,
        -0.057 - i * 0.032,
      ).rotation.x = -0.3;
    }
    part(
      new T.CylinderGeometry(0.009, 0.009, 0.015, 10),
      trim,
      side * 0.047,
      0.203,
      -0.07,
    );
  }
  addCrown();
  function addCrown() {
    const cap = [
      [0.19, 0.067, -0.133],
      [0.21, 0.082, -0.052],
      [0.205, 0.076, 0.024],
      [0.184, 0.061, 0.108],
    ];
    surface(pearl, cap.length, 12, (j, u) => {
      const [y, w, z] = cap[j],
        t = u * 2 - 1;
      return [w * t, y - 0.021 * t * t, z];
    });
  }
  // Inset slots follow the curved chin bar and the exhaust lip at the rear.
  for (let i = -1; i <= 1; i++) {
    surface(gasket, 3, 5, (j, u) => {
      const a = i * 0.16 + (u - 0.5) * 0.095;
      return [
        0.181 * Math.sin(a),
        [-0.148, -0.128, -0.104][j],
        -[0.297, 0.314, 0.303][j] * Math.cos(a),
      ];
    });
  }
  surface(
    silver,
    3,
    26,
    (j, u) => {
      const a = (u - 0.5) * 2.6;
      return [
        0.19 * Math.sin(a),
        -0.075 + 0.008 * j + 0.02 * Math.cos(a),
        (0.22 + 0.002 * j) * Math.cos(a),
      ];
    },
    true,
  );
  for (const side of [-1, 1]) {
    const vent = part(
      new T.SphereGeometry(1, 16, 8),
      trim,
      side * 0.09,
      0.107,
      -0.323,
    );
    vent.scale.set(0.015, 0.004, 0.032);
    vent.rotation.x = -0.48;
  }
}
