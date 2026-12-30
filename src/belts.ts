import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// A single instanced draw for both belts. Follow the sprockets and lower bogies
// at constant arc speed, with separate left and right distances when turning.
export function trackBelts(root: T.Group) {
  const path = new T.CurvePath<T.Vector2>();
  const nodes: T.Vector2[] = [];
  for (const side of [-1, 1]) {
    const arc = (z: number, y: number, r: number, a: number, b: number) => {
      for (let j = 0; j <= 12; j++) {
        const t = a + ((b - a) * j) / 12;
        nodes.push(
          new T.Vector2(side * (z + r * Math.sin(t)), y + r * Math.cos(t)),
        );
      }
    };
    if (side < 0) {
      arc(1.94, 0.84, 0.34, 0, 2.25);
      arc(1.4, 0.26, 0.21, 2.25, Math.PI);
    } else {
      arc(1.4, 0.26, 0.21, Math.PI, 2.25);
      arc(1.94, 0.84, 0.34, 2.25, 0);
    }
  }
  nodes.forEach((a, i) =>
    path.add(new T.LineCurve(a, nodes[(i + 1) % nodes.length])),
  );
  const count = 76,
    length = path.getLength(),
    pitch = length / count;
  const shoe = mergeGeometries([
    new T.BoxGeometry(0.49, 0.064, pitch * 1.02),
    new T.BoxGeometry(0.46, 0.104, pitch * 0.43),
  ]);
  const belt = new T.InstancedMesh(
    shoe,
    new T.MeshStandardMaterial({ color: 0x242830 }),
    count * 2,
  );
  belt.name = "Tracks";
  belt.castShadow = true;
  root.add(belt);
  const matrix = new T.Matrix4();
  const phases = new WeakMap<T.InstancedMesh, number[]>();
  // Cache path poses so the simulation only copies matrices.
  const poses = Array.from({ length: count * 32 }, (_, i) => {
    const u = i / (count * 32),
      p = path.getPoint(u),
      t = path.getTangent(u);
    return new T.Matrix4()
      .makeRotationX(-Math.atan2(t.y, t.x))
      .setPosition(0, p.y, p.x);
  });
  function update(
    distance: number,
    steer: number,
    target: T.InstancedMesh = belt,
  ) {
    let offset = phases.get(target);
    if (!offset) {
      offset = [0, 0];
      phases.set(target, offset);
    }
    for (let j = 0; j < 2; j++) {
      const side = j * 2 - 1;
      offset[j] =
        (offset[j] + (distance * (1 - side * steer * 0.4)) / length + 1) % 1;
      for (let i = 0; i < count; i++) {
        matrix.copy(
          poses[(i * 32 + Math.round(offset[j] * poses.length)) % poses.length],
        );
        matrix.elements[12] = side * 1.02;
        target.setMatrixAt(j * count + i, matrix);
      }
    }
    target.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);
  return update;
}
